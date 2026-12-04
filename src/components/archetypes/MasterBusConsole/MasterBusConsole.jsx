import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { L2RotaryKnob } from '../../Primitives/L2RotaryKnob.jsx';
import { SectionHeader, SECTION_HEADER_SANS } from '../../Primitives/SectionHeader.jsx';
import { computeEqResponseCurve, COMP_RATIOS, SC_FILTER_HZ, EQ_HZ_RANGE, EQ_GAIN_MAX_DB, clampBandHz } from '../../../dsp/MasterBusEngine.js';
import { Tooltip } from '../../Common/Tooltip.jsx';

// L2 MasterBusConsole archetype. Fills 100% of Zone C3 inner width (no fixed width), height capped at 620px.
// Zones: meter bridge (96px) | processor bay (215px) | output strip (128px) | dock (flex-1).
const CHASSIS_CLASS = 'w-full h-full max-h-[620px] flex flex-col overflow-hidden';
const LIMITER_MODE_ORDER = ['clean', 'warm', 'brickwall'];
const LIMITER_LABEL = { clean: 'CLN', warm: 'WRM', brickwall: 'BRK' };

// 4-step detents. Sidechain FILTER: OFF (20 Hz), 60, 100, 160 Hz. RATIO: 2:1, 4:1, 6:1, 10:1.
const FILTER_DETENTS = SC_FILTER_HZ.map((hz, i) => ({
  value: hz,
  label: i === 0 ? 'OFF' : `${hz}Hz`,
  sublabel: i === 0 ? '20 Hz' : undefined,
}));
const RATIO_DETENTS = COMP_RATIOS.map((r) => ({ value: r, label: `${r}:1` }));

// Header tooltips (L2-style, knob-by-knob). Rendered through the shared <Tooltip tip={...} /> bubble.
const COMP_TIP = 'Stereo VCA bus compressor. THRESHOLD: sets the level where compression starts. MAKEUP: restores output volume after compression. RATIO: sets compression strength (2:1 to 10:1). ATTACK / RELEASE: sets how fast gain clamps and recovers. FILTER: exempts low bass below the cutoff from triggering compression.';
const EQ_TIP = 'Master EQ. Four wide bells: drag a numbered node left or right to set its frequency, and up or down to set its gain (±6 dB). Sub HPF stays fixed at the bottom of the chain.';
const SPATIAL_TIP = 'Stereo field processor. For WIDTH, turn left to narrow toward mono (0%) or right to widen the stereo image (200%). For MONO, turn up to center all bass below the cutoff (0–300 Hz) for a tight low end.';
const LIMITER_TIP = 'L2-style brickwall limiter. For PUSH, turn up to drive the mix harder into the limiter for louder output. For CEIL, set the hard maximum output ceiling (-6.0 to -0.1 dB). Click [CLN / WRM / BRK] to switch transparent, warm, or hard brickwall character.';

// Machined hardware surface: .tactile-chassis bevel + drop shadow on the var(--panel-bg) / var(--border) palette.
const MACHINED = 'tactile-chassis rounded';
const zoneStyle = { flexShrink: 0, overflow: 'hidden', position: 'relative' };
const labelStyle = { fontFamily: 'monospace', fontSize: 8, color: '#6b7a99', letterSpacing: 1, textTransform: 'uppercase' };
// Meter ballistics: fast attack (~20 ms), smooth exponential release (~280 ms), floored at -60 dB.
const METER_FLOOR_DB = -60;
const METER_ATTACK_MS = 20;
const METER_RELEASE_MS = 280;

const ballistic = (prev, target, dtMs) => {
  if (!Number.isFinite(prev)) return target;
  const tc = target > prev ? METER_ATTACK_MS : METER_RELEASE_MS;
  const a = 1 - Math.exp(-Math.max(0, dtMs) / tc);
  return prev + (target - prev) * a;
};
// Snaps a ballistic value onto its target once within 0.01 dB so decays end exactly at the floor / 0 dB.
const settle = (v, target) => (Math.abs(v - target) < 0.01 ? target : v);

// Decoupled Jewel Power LED. stopPropagation keeps the click from switching tabs; reused by SPATIAL / LIMITER headers.
function JewelPower({ on, onToggle, dataParam, dataSlot }) {
  return (
    <button
      type="button"
      data-param={dataParam}
      data-slot={dataSlot}
      data-primitive="JewelPower"
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      style={{
        width: 12, height: 12, borderRadius: '50%', padding: 0, cursor: 'pointer',
        border: '1px solid #242b35',
        background: on ? '#00e5ff' : '#1b2028',
        boxShadow: on ? '0 0 6px #00e5ff' : 'none',
        opacity: on ? 1 : 0.45,
      }}
    />
  );
}

// Segmented LED bar for the C3 meter bridge. OUT lights amber, overs (> -0.5 dB) red; GR lights amber, red above 8 dB.
const LED_SEGMENTS = 24;
const READOUT_CLASS_STYLE = { minWidth: 56, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };
function MeterRow({ label, value, gr = false }) {
  const span = gr ? 12 : 60;
  const lit = Math.round(Math.max(0, Math.min(1, gr ? Math.abs(value) / span : (value - METER_FLOOR_DB) / span)) * LED_SEGMENTS);
  const readout = gr ? `${(-Math.abs(value)).toFixed(1)} dB` : `${value.toFixed(1)} dB`;
  const over = gr ? Math.abs(value) > 8 : value > -0.5;
  const onColor = over ? '#ef4444' : '#f59e0b';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      <span style={{ ...labelStyle, width: 34, fontSize: 7 }}>{label}</span>
      <div style={{ flex: 1, display: 'flex', gap: 1, height: 8, padding: 1, background: '#0a0d12', border: '1px solid var(--border)', borderRadius: 1, boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.7)' }}>
        {Array.from({ length: LED_SEGMENTS }, (_, i) => {
          const on = i < lit;
          return (
            <div
              key={i}
              style={{ flex: 1, background: on ? (over ? '#ef4444' : onColor) : 'rgba(255,255,255,0.05)', boxShadow: on ? `0 0 3px ${onColor}` : 'none' }}
            />
          );
        })}
      </div>
      <span className="min-w-[56px] text-right whitespace-nowrap tabular-nums" style={{ ...labelStyle, ...READOUT_CLASS_STYLE, color: '#fbbf24' }}>{readout}</span>
    </div>
  );
}

// Dual-bar LED meter drawn from tokens (no meter primitive exists in src/).
function BarMeter({ value, max, color }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div style={{ height: 8, background: '#0a0d12', border: '1px solid #242b35', borderRadius: 1 }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, boxShadow: `0 0 4px ${color}` }} />
    </div>
  );
}

// Log-frequency mapping for the EQ curve: 20 Hz .. 20 kHz across the plot width.
const EQ_LOG_MIN = Math.log10(20);
const EQ_LOG_MAX = Math.log10(20000);
const EQ_PLOT_W = 240;
const EQ_PLOT_H = 128;
const EQ_DB_MAX = EQ_GAIN_MAX_DB;
const xOfHz = (hz) => ((Math.log10(hz) - EQ_LOG_MIN) / (EQ_LOG_MAX - EQ_LOG_MIN)) * EQ_PLOT_W;
const hzOfX = (x) => Math.pow(10, EQ_LOG_MIN + (x / EQ_PLOT_W) * (EQ_LOG_MAX - EQ_LOG_MIN));
const yOfDb = (db) => EQ_PLOT_H / 2 - (Math.max(-EQ_DB_MAX, Math.min(EQ_DB_MAX, db)) / EQ_DB_MAX) * (EQ_PLOT_H / 2 - 8);
const dbOfY = (y) => ((EQ_PLOT_H / 2 - y) / (EQ_PLOT_H / 2 - 8)) * EQ_DB_MAX;
const EQ_AXIS_LABELS = [{ hz: 100, text: '100Hz' }, { hz: 500, text: '500Hz' }, { hz: 2000, text: '2k' }, { hz: 10000, text: '10k' }];
// Four numbered nodes: index 1..4 maps to LOW, LO-MID, HI-MID, HIGH. `key` names the Hz field, `gainKey` the dB field.
const EQ_NODES = [
  { n: 1, key: 'lowHz', gainKey: 'low', range: EQ_HZ_RANGE.low },
  { n: 2, key: 'midLowHz', gainKey: 'lowMid', range: EQ_HZ_RANGE.midLow },
  { n: 3, key: 'midHighHz', gainKey: 'mid', range: EQ_HZ_RANGE.midHigh },
  { n: 4, key: 'airHz', gainKey: 'air', range: EQ_HZ_RANGE.air },
];

// Interactive EQ curve: pointer-drag nodes (x = frequency, y = gain). Shares computeEqResponseCurve with the DSP.
const EqCurve = React.memo(function EqCurve({ params, nodes, onNodeMove, disabled }) {
  const svgRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const frequencies = useMemo(() => Array.from({ length: 96 }, (_, i) => hzOfX((i / 95) * EQ_PLOT_W)), []);
  const db = computeEqResponseCurve(params, frequencies);
  const path = db.map((v, i) => `${i === 0 ? 'M' : 'L'} ${((i / 95) * EQ_PLOT_W).toFixed(1)} ${yOfDb(v).toFixed(1)}`).join(' ');
  const area = `${path} L ${EQ_PLOT_W} ${EQ_PLOT_H / 2} L 0 ${EQ_PLOT_H / 2} Z`;
  const toPlot = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(EQ_PLOT_W, ((e.clientX - rect.left) / rect.width) * EQ_PLOT_W)),
      y: Math.max(0, Math.min(EQ_PLOT_H, ((e.clientY - rect.top) / rect.height) * EQ_PLOT_H)),
    };
  };
  const onPointerDown = (node) => (e) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag(node.n);
  };
  const onPointerMove = (e) => {
    if (drag === null || disabled) return;
    const { x, y } = toPlot(e);
    const spec = EQ_NODES[drag - 1];
    const db = Math.max(-EQ_GAIN_MAX_DB, Math.min(EQ_GAIN_MAX_DB, Math.round(dbOfY(y) * 10) / 10));
    onNodeMove(spec, { hz: clampBandHz(hzOfX(x), spec.range), db });
  };
  const endDrag = () => setDrag(null);
  // Double-click resets the band to its default centre frequency and 0 dB. Clears any drag latch first.
  const onNodeReset = (node) => (e) => {
    if (disabled) return;
    e.preventDefault();
    setDrag(null);
    onNodeMove(node, { hz: node.range.def, db: 0 });
  };
  return (
    <div
      ref={svgRef}
      data-slot="c3-eq-curve"
      className="w-full relative"
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{ height: EQ_PLOT_H, boxSizing: 'border-box', background: '#0a0d12', border: '1px solid #242b35', touchAction: 'none', userSelect: 'none', overflow: 'hidden' }}
    >
      <svg viewBox={`0 0 ${EQ_PLOT_W} ${EQ_PLOT_H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full block" style={{ pointerEvents: 'none' }}>
        <line x1="0" x2={EQ_PLOT_W} y1={EQ_PLOT_H / 2} y2={EQ_PLOT_H / 2} stroke="#2c3a57" strokeDasharray="3 3" />
        {EQ_AXIS_LABELS.map((a) => (
          <line key={a.hz} x1={xOfHz(a.hz)} x2={xOfHz(a.hz)} y1="0" y2={EQ_PLOT_H} stroke="#1b2332" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={area} fill="rgba(0,229,255,0.12)" />
        <path d={path} fill="none" stroke="#00e5ff" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {nodes.map((node, i) => {
        const spec = EQ_NODES[i];
        const active = drag === spec.n;
        return (
          <div
            key={spec.n}
            role="slider"
            aria-label={`Node ${spec.n} frequency and gain`}
            data-slot={`c3-eq-node-${spec.n}`}
            data-hz={Math.round(node.hz)}
            data-db={node.db.toFixed(1)}
            onPointerDown={onPointerDown(spec)}
            onDoubleClick={onNodeReset(spec)}
            style={{
              position: 'absolute', left: `${(xOfHz(node.hz) / EQ_PLOT_W) * 100}%`, top: yOfDb(node.db),
              transform: 'translate(-50%, -50%)', width: 16, height: 16, borderRadius: '50%', boxSizing: 'border-box',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'monospace', fontSize: 9, lineHeight: 1,
              color: active ? '#0a0d12' : '#00e5ff', background: active ? '#00e5ff' : '#0a0d12', border: '1px solid #00e5ff',
              boxShadow: active ? '0 0 6px #00e5ff' : 'none', cursor: disabled ? 'default' : 'grab',
            }}
          >
            {spec.n}
          </div>
        );
      })}
      {EQ_AXIS_LABELS.map((a) => (
        <span key={a.hz} style={{ ...labelStyle, position: 'absolute', left: `${(xOfHz(a.hz) / EQ_PLOT_W) * 100}%`, bottom: 1, transform: 'translateX(-50%)', fontSize: 7, pointerEvents: 'none' }}>{a.text}</span>
      ))}
    </div>
  );
});

// Signed dB readout: +X.XdB / -X.XdB / 0.0dB. Values inside +/-0.05 dB read as 0.0dB.
const fmtDb = (v) => {
  const r = Math.round((Number.isFinite(v) ? v : 0) * 10) / 10;
  if (r === 0) return '0.0dB';
  return `${r > 0 ? '+' : '-'}${Math.abs(r).toFixed(1)}dB`;
};
const EQ_READOUT = { fontFamily: 'monospace', fontSize: 8, color: '#00e5ff', whiteSpace: 'nowrap' };
const EQ_HZ_LABEL = (hz) => (hz >= 1000 ? `${Number((hz / 1000).toFixed(1))}k` : `${Math.round(hz)}Hz`);

const DEFAULT_STATE = {
  compBypass: false, eqBypass: false, thresh: -20, attack: 10, release: 150, ratio: 2, makeup: 0,
  sub: 20, low: 0, mid: 0, air: 0, width: 1, mono: 0, push: 0, ceil: -0.1, limiterMode: 'clean',
  lowHz: EQ_HZ_RANGE.low.def, midLowHz: EQ_HZ_RANGE.midLow.def, midHighHz: EQ_HZ_RANGE.midHigh.def, airHz: EQ_HZ_RANGE.air.def,
};

// Master bus console. Uncontrolled by default; pass `value` and `onChange` to control state.
// `meters` takes { grDb, outPeakDb, outRmsDb } from MasterBusEngine (all optional).
export function MasterBusConsole({ value, onChange, bottomSlot, meters }) {
  const [internal, setInternal] = useState(DEFAULT_STATE);
  const [tab, setTab] = useState('comp');
  const [meterMode, setMeterMode] = useState('gr');
  const p = value || internal;
  const set = (key, v) => {
    const next = { ...p, [key]: v };
    if (onChange) onChange(next);
    else setInternal(next);
  };
  // Normalized EQ state for the UI and the curve (mirrors the DSP clamps in MasterBusEngine).
  // Four wide bells: low = LOW, midLow = LO-MID, midHigh = HI-MID, air = HIGH. Sub HPF stays in the chain.
  const eqOff = p.eqEnabled === false || p.eqBypass === true;
  const lowHz = clampBandHz(p.lowHz, EQ_HZ_RANGE.low);
  const midLowHz = clampBandHz(p.midLowHz, EQ_HZ_RANGE.midLow);
  const midHighHz = clampBandHz(p.midHighHz, EQ_HZ_RANGE.midHigh);
  const airHz = clampBandHz(p.airHz, EQ_HZ_RANGE.air);
  const gainOf = (v) => (Number.isFinite(Number(v)) ? Math.max(-EQ_GAIN_MAX_DB, Math.min(EQ_GAIN_MAX_DB, Number(v))) : 0);
  const lowGain = gainOf(p.low);
  const lowMidGain = gainOf(p.lowMid);
  const midGain = gainOf(p.mid);
  const airGain = gainOf(p.air);
  // Memoized on the EQ parameters only: meter frames never re-run the curve transfer math.
  const eqParams = useMemo(
    () => ({
      eqBypass: eqOff, subHpfHz: p.sub, lowHz, lowShelfDb: lowGain, midLowHz, midLowDb: lowMidGain,
      midHighHz, midTiltDb: midGain, airHz, airShelfDb: airGain,
    }),
    [eqOff, p.sub, lowHz, lowGain, midLowHz, lowMidGain, midHighHz, midGain, airHz, airGain]
  );
  const eqNodes = useMemo(
    () => [
      { hz: lowHz, db: lowGain },
      { hz: midLowHz, db: lowMidGain },
      { hz: midHighHz, db: midGain },
      { hz: airHz, db: airGain },
    ],
    [lowHz, lowGain, midLowHz, lowMidGain, midHighHz, midGain, airHz, airGain]
  );
  // Drag handler: node 1..4 writes its frequency and gain keys through the shared set().
  // Stable identity across meter frames so the memoized EqCurve never re-runs the transfer curve.
  const onEqNodeMove = useCallback((spec, { hz, db }) => {
    const next = { ...p, [spec.key]: hz, [spec.gainKey]: db };
    if (onChange) onChange(next);
    else setInternal(next);
  }, [p, onChange]);
  // Smoothed meter ballistics (fast attack ~20 ms, exponential release ~280 ms). Only the displayed
  // values are smoothed; the live AudioParam path is never touched by meter frames.
  const rawGr = Number.isFinite(meters?.grDb) ? meters.grDb : 0;
  const rawOutPeak = Number.isFinite(meters?.outPeakDb) ? meters.outPeakDb : METER_FLOOR_DB;
  const rawOutLeft = Number.isFinite(meters?.outLeftDb) ? meters.outLeftDb : rawOutPeak;
  const rawOutRight = Number.isFinite(meters?.outRightDb) ? meters.outRightDb : rawOutPeak;
  const smoothRef = useRef({ gr: 0, outLeft: METER_FLOOR_DB, outRight: METER_FLOOR_DB, t: null });
  const [smooth, setSmooth] = useState({ gr: 0, outLeft: METER_FLOOR_DB, outRight: METER_FLOOR_DB });
  // Self-driving rAF loop: keeps decaying toward the targets until every value settles, so a Stop
  // (targets fall to the idle floor / 0 dB GR) animates to silence instead of freezing after one step.
  useEffect(() => {
    const targetGr = Math.abs(rawGr);
    const targetOutLeft = Math.max(METER_FLOOR_DB, rawOutLeft);
    const targetOutRight = Math.max(METER_FLOOR_DB, rawOutRight);
    const hasRaf = typeof requestAnimationFrame === 'function';
    let frame = null;
    const step = () => {
      frame = null;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const s = smoothRef.current;
      const dt = s.t === null ? 16 : now - s.t;
      s.t = now;
      s.gr = settle(ballistic(s.gr, targetGr, dt), targetGr);
      s.outLeft = Math.max(METER_FLOOR_DB, settle(ballistic(s.outLeft, targetOutLeft, dt), targetOutLeft));
      s.outRight = Math.max(METER_FLOOR_DB, settle(ballistic(s.outRight, targetOutRight, dt), targetOutRight));
      setSmooth({ gr: s.gr, outLeft: s.outLeft, outRight: s.outRight });
      const settled = s.gr === targetGr && s.outLeft === targetOutLeft && s.outRight === targetOutRight;
      if (!settled && hasRaf) frame = requestAnimationFrame(step);
    };
    step();
    return () => {
      if (frame !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
    };
  }, [rawGr, rawOutLeft, rawOutRight]);
  const gr = smooth.gr;
  const outLeft = smooth.outLeft;
  const outRight = smooth.outRight;
  const cycleLimiter = () => {
    const i = LIMITER_MODE_ORDER.indexOf(p.limiterMode);
    set('limiterMode', LIMITER_MODE_ORDER[(i + 1) % LIMITER_MODE_ORDER.length]);
  };
  const tabs = [
    { id: 'comp', label: 'Master COMP', on: p.compEnabled, key: 'compEnabled', param: 'master-comp-enabled' },
    { id: 'eq', label: 'Master EQ', on: p.eqEnabled, key: 'eqEnabled', param: 'master-eq-enabled' },
  ];

  return (
    <div
      data-slot="c3-master-rack"
      className={`cyber-panel rounded ${CHASSIS_CLASS}`}
      data-width-mode="fill"
      style={{ fontFamily: 'monospace', color: 'var(--text-main)' }}
    >
      {/* C3 Area Label: MASTER BUS (shared SectionHeader typography, identical to C1 / C2 area labels). */}
      <div className="shrink-0 px-2 pt-1.5 pb-1">
        <SectionHeader as="h2" style={{ fontFamily: SECTION_HEADER_SANS }}>Master Bus</SectionHeader>
      </div>
      {/* Top meter bridge: 96px. OUT (L/R) and GR render simultaneously; the badge toggles the mode label only. */}
      <div data-slot="c3-master-meter" className={MACHINED} style={{ ...zoneStyle, height: 96, padding: '6px 8px', border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={labelStyle}>Bus Meter</span>
          <button
            type="button"
            data-slot="c3-meter-mode"
            data-param="master-meter-mode"
            onClick={() => setMeterMode((m) => (m === 'gr' ? 'out' : 'gr'))}
            style={{ ...labelStyle, background: 'transparent', border: '1px solid var(--border)', borderRadius: 2, padding: '1px 4px', cursor: 'pointer', color: '#fbbf24' }}
          >
            {meterMode === 'gr' ? '[ OUT + GR ]' : '[ GR | OUT ]'}
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <MeterRow label="OUT L" value={outLeft} />
          <MeterRow label="OUT R" value={outRight} />
          <MeterRow label="GR" value={-gr} gr />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', ...labelStyle, fontSize: 7, marginTop: 2, color: '#6b7a99' }}>
          <span>-36</span><span>-18</span><span>-6</span><span>0 dB</span>
        </div>
      </div>

      {/* Processor bay: 215px */}
      <div data-slot="c3-comp-eq-bay" className={MACHINED} style={{ ...zoneStyle, height: 215, border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', height: 26 }}>
          {tabs.map((t) => (
            <div
              key={t.id}
              role="tab"
              data-slot={`c3-${t.id}-tab`}
              data-param="master-bay-tab"
              data-tab={t.id}
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 6px',
                fontFamily: 'monospace', fontSize: 9, letterSpacing: 1, cursor: 'pointer',
                color: tab === t.id ? '#00e5ff' : '#6b7a99',
                background: tab === t.id ? '#0a0d12' : '#141820',
                borderBottom: '1px solid #242b35',
              }}
            >
              <span>{t.label}</span>
              <JewelPower dataSlot={`c3-${t.id}-power`} dataParam={t.param} on={t.on} onToggle={() => set(t.key, !p[t.key])} />
              <Tooltip tip={t.id === 'comp' ? COMP_TIP : EQ_TIP} />
            </div>
          ))}
        </div>
        {tab === 'comp' ? (
          <div data-slot="c3-comp-view" style={{ padding: 6, opacity: p.compBypass ? 0.35 : 1, pointerEvents: p.compBypass ? 'none' : 'auto' }}>
            {/* 2 x 3 symmetric grid. Top: ATTACK | RELEASE | FILTER (SC HPF, 4-step). Bottom: THRESH | MAKEUP | RATIO (4-step). */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', rowGap: 6, justifyItems: 'center' }}>
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-comp-attack" label="Attack" min={0.1} max={100} step={0.1} unit="ms" value={p.attack} onChange={(v) => set('attack', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-comp-release" label="Release" min={10} max={1000} step={1} unit="ms" value={p.release} onChange={(v) => set('release', v)} />
              <L2RotaryKnob size="micro" detents={FILTER_DETENTS} dataSlot="master-comp-filter" label="Filter" value={p.scFilter} onChange={(v) => set('scFilter', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-comp-thresh" label="Threshold" min={-50} max={0} step={0.5} unit="dB" value={p.thresh} onChange={(v) => set('thresh', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-comp-makeup" label="Makeup" min={0} max={18} step={0.5} unit="dB" value={p.makeup} onChange={(v) => set('makeup', v)} />
              <L2RotaryKnob size="micro" detents={RATIO_DETENTS} dataSlot="master-comp-ratio" label="Ratio" value={p.ratio} onChange={(v) => set('ratio', v)} />
            </div>
          </div>
        ) : (
          <div data-slot="c3-eq-view" style={{ padding: 6, position: 'relative', opacity: eqOff ? 0.35 : 1, pointerEvents: eqOff ? 'none' : 'auto' }}>
            <EqCurve params={eqParams} nodes={eqNodes} onNodeMove={onEqNodeMove} disabled={eqOff} />
            {/* Minimal telemetry: one readout per node (freq / gain). Sub HPF and gain knobs are kept in the DOM, visually hidden. */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginTop: 6 }}>
              {EQ_NODES.map((spec, i) => (
                <div key={spec.n} data-slot={`c3-eq-telemetry-${spec.n}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, minWidth: 0 }}>
                  <span style={{ ...labelStyle, fontSize: 7 }}>{spec.n}</span>
                  <span style={{ ...EQ_READOUT, fontSize: 8 }}>{EQ_HZ_LABEL(eqNodes[i].hz)}</span>
                  <span style={{ ...EQ_READOUT, fontSize: 8 }}>{fmtDb(eqNodes[i].db)}</span>
                </div>
              ))}
            </div>
            <div aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', opacity: 0, pointerEvents: 'none' }}>
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-eq-sub" label="Sub HPF" min={20} max={120} step={1} unit="Hz" value={p.sub} onChange={(v) => set('sub', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-eq-low" label="Gain" min={-EQ_GAIN_MAX_DB} max={EQ_GAIN_MAX_DB} step={0.1} unit="dB" value={lowGain} onChange={(v) => set('low', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-eq-mid" label="Gain" min={-EQ_GAIN_MAX_DB} max={EQ_GAIN_MAX_DB} step={0.1} unit="dB" value={midGain} onChange={(v) => set('mid', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-eq-air" label="Gain" min={-EQ_GAIN_MAX_DB} max={EQ_GAIN_MAX_DB} step={0.1} unit="dB" value={airGain} onChange={(v) => set('air', v)} />
            </div>
          </div>
        )}
      </div>

      {/* Output strip: 112px, two equal columns. Each card: title row (top-left) + readouts (bottom). */}
      <div style={{ ...zoneStyle, height: 128, display: 'flex', gap: 4, padding: '4px 6px 6px', border: '1px solid var(--border)' }}>
        <div data-slot="c3-master-spatial" className={MACHINED} style={{ flex: 1, border: '1px solid var(--border)', padding: 4, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={labelStyle}>Spatial</span>
            <JewelPower dataSlot="c3-spatial-power" dataParam="master-spatial-enabled" on={p.spatialEnabled !== false} onToggle={() => set('spatialEnabled', !(p.spatialEnabled !== false))} />
            <Tooltip tip={SPATIAL_TIP} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 2 }}>
            <L2RotaryKnob size="micro" mode="continuous" dataSlot="c3-stereo-width" label="Width" min={0} max={2} step={0.01} unit="" value={p.width} onChange={(v) => set('width', v)} />
            <L2RotaryKnob size="micro" mode="continuous" dataSlot="c3-mono-maker" label="Mono" min={0} max={300} step={1} unit="Hz" value={p.mono} onChange={(v) => set('mono', v)} />
          </div>
        </div>
        <div data-slot="c3-master-limiter" className={MACHINED} style={{ flex: 1, border: '1px solid var(--border)', padding: 4, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={labelStyle}>Limiter</span>
            <JewelPower dataSlot="c3-limiter-power" dataParam="master-limiter-enabled" on={p.limiterEnabled !== false} onToggle={() => set('limiterEnabled', !(p.limiterEnabled !== false))} />
            <Tooltip tip={LIMITER_TIP} />
            <button
              type="button"
              data-slot="c3-limiter-mode"
              data-param="master-limiter-mode"
              onClick={cycleLimiter}
              style={{ ...labelStyle, background: 'transparent', border: '1px solid #242b35', padding: '0 3px', cursor: 'pointer', color: '#00e5ff' }}
            >
              {LIMITER_LABEL[p.limiterMode]}
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 2 }}>
            <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-limiter-push" label="Push" min={0} max={18} step={0.1} unit="dB" value={p.push} onChange={(v) => set('push', v)} />
            <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-limiter-ceil" label="Ceil" min={-6} max={-0.1} step={0.1} unit="dB" value={p.ceil} onChange={(v) => set('ceil', v)} />
          </div>
        </div>
      </div>

      {/* Host dock: fills remaining height; hosts EXPORT & RENDER + PROVENANCE LAB without scrolling. */}
      <div data-slot="c3-export-dock" className={`flex-1 min-h-0 ${MACHINED}`} style={{ ...zoneStyle, border: '1px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
        {bottomSlot || <span style={{ ...labelStyle, color: '#242b35', margin: 'auto' }}>RESERVED HOST DOCK</span>}
      </div>
    </div>
  );
}

export default MasterBusConsole;
