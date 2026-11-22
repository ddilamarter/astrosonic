import React, { useEffect, useMemo, useRef, useState } from 'react';
import { L2RotaryKnob } from '../../Primitives/L2RotaryKnob.jsx';
import { SectionHeader, SECTION_HEADER_SANS } from '../../Primitives/SectionHeader.jsx';
import { computeEqResponseCurve, COMP_RATIOS, SC_FILTER_HZ } from '../../../dsp/MasterBusEngine.js';
import { Tooltip } from '../../Common/Tooltip.jsx';

// L2 MasterBusConsole archetype. Fills 100% of Zone C3 inner width (no fixed width), height capped at 620px.
// Zones: meter bridge (96px) | processor bay (215px) | output strip (128px) | dock (flex-1).
const CHASSIS_CLASS = 'w-full h-full max-h-[620px] flex flex-col overflow-hidden';
const EQ_FREQS = Array.from({ length: 64 }, (_, i) => 20 * Math.pow(1000, i / 63));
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
const EQ_TIP = '4-band master EQ. SUB HPF: cuts sub-audible rumble (20–120 Hz). LOW: boosts or cuts bass weight (±6 dB). MID TILT: pivots midrange warmth vs. clarity (±6 dB). AIR: boosts or cuts high-frequency shimmer (±6 dB).';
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

// Live EQ curve. Uses the same computeEqResponseCurve transfer function as the DSP and tests.
const EqCurve = React.memo(function EqCurve({ params }) {
  const db = computeEqResponseCurve(params, EQ_FREQS);
  const W = 240, H = 86, MAX = 12;
  const xOf = (i) => (i / (EQ_FREQS.length - 1)) * W;
  const yOf = (v) => H / 2 - (Math.max(-MAX, Math.min(MAX, v)) / MAX) * (H / 2 - 4);
  const path = db.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`).join(' ');
  const area = `${path} L ${W} ${H / 2} L 0 ${H / 2} Z`;
  return (
    <svg data-slot="c3-eq-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full block" style={{ height: 54, boxSizing: 'border-box', background: '#0a0d12', border: '1px solid #242b35' }}>
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#2c3a57" strokeDasharray="3 3" />
      <path d={area} fill="rgba(0,229,255,0.12)" />
      <path d={path} fill="none" stroke="#00e5ff" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
});

const DEFAULT_STATE = {
  compBypass: false, eqBypass: false, thresh: -20, attack: 10, release: 150, ratio: 2, makeup: 0,
  sub: 20, low: 0, mid: 0, air: 0, width: 1, mono: 0, push: 0, ceil: -0.1, limiterMode: 'clean',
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
  // Memoized on the EQ parameters only: meter frames never re-run the curve transfer math.
  const eqParams = useMemo(
    () => ({ eqBypass: !p.eqEnabled, subHpfHz: p.sub, lowShelfDb: p.low, midTiltDb: p.mid, airShelfDb: p.air }),
    [p.eqEnabled, p.sub, p.low, p.mid, p.air]
  );
  // Smoothed meter ballistics (fast attack ~20 ms, exponential release ~280 ms). Only the displayed
  // values are smoothed; the live AudioParam path is never touched by meter frames.
  const rawGr = Number.isFinite(meters?.grDb) ? meters.grDb : 0;
  const rawOutPeak = Number.isFinite(meters?.outPeakDb) ? meters.outPeakDb : METER_FLOOR_DB;
  const rawOutLeft = Number.isFinite(meters?.outLeftDb) ? meters.outLeftDb : rawOutPeak;
  const rawOutRight = Number.isFinite(meters?.outRightDb) ? meters.outRightDb : rawOutPeak;
  const smoothRef = useRef({ gr: 0, outLeft: METER_FLOOR_DB, outRight: METER_FLOOR_DB, t: null });
  const [smooth, setSmooth] = useState({ gr: 0, outLeft: METER_FLOOR_DB, outRight: METER_FLOOR_DB });
  useEffect(() => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const s = smoothRef.current;
    const dt = s.t === null ? 16 : now - s.t;
    s.t = now;
    s.gr = ballistic(s.gr, Math.abs(rawGr), dt);
    s.outLeft = Math.max(METER_FLOOR_DB, ballistic(s.outLeft, Math.max(METER_FLOOR_DB, rawOutLeft), dt));
    s.outRight = Math.max(METER_FLOOR_DB, ballistic(s.outRight, Math.max(METER_FLOOR_DB, rawOutRight), dt));
    setSmooth({ gr: s.gr, outLeft: s.outLeft, outRight: s.outRight });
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
          <div data-slot="c3-eq-view" style={{ padding: 6, opacity: p.eqBypass ? 0.35 : 1, pointerEvents: p.eqBypass ? 'none' : 'auto' }}>
            <EqCurve params={eqParams} />
            <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 4 }}>
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-eq-sub" label="Sub HPF" min={20} max={120} step={1} unit="Hz" value={p.sub} onChange={(v) => set('sub', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-eq-low" label="Low" min={-6} max={6} step={0.1} unit="dB" value={p.low} onChange={(v) => set('low', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-eq-mid" label="Mid Tilt" min={-6} max={6} step={0.1} unit="dB" value={p.mid} onChange={(v) => set('mid', v)} />
              <L2RotaryKnob size="micro" mode="continuous" dataSlot="master-eq-air" label="Air" min={-6} max={6} step={0.1} unit="dB" value={p.air} onChange={(v) => set('air', v)} />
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
