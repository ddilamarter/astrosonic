import React, { useState, useRef } from 'react';
import { useAppStore, TRACK_PALETTE, computeScrubSnap } from '../../store/useAppStore.js';
import { getDatasetVectorConfig } from '../../constants/datasetVectors.js';

// Phase 1 (UI-first prototype): local-state only. No audio / DSP wiring.
const SOURCE_OPTIONS = [
  'None',
  'Kepler-186f Flux',
  'Metric LFO 1 (Sine)',
  'Metric LFO 2 (Random S&H)',
  'Phrase Macro Ramp',
];

// Verified live Web Audio destinations (the only options offered in the dropdown).
export const LIVE_TARGET_DESTINATIONS = [
  { value: '01 SCU Transient', label: '01 SCULPT Transient [ATTACK SHAPE]' },
  { value: '03 DYN Threshold', label: '03 DYNAMICS Threshold [DUCK PUNCH]' },
  { value: '09 RHYTHM Gate', label: '09 RHYTHM Gate [HARD CHOP]' },
  { value: '05 FLT Cutoff', label: '05 FILTER Cutoff [WIDE SWEEP]' },
  { value: '05 FLT Reso', label: '05 FILTER Reso [RESONANCE PEAK]' },
  { value: '08 PAN Offset', label: '08 PAN Offset [STEREO SWEEP]' },
  { value: '04 RVB Space', label: '04 REVERB Space (Wet Bloom)' },
  { value: '07 EQ Formant', label: '07 EQ Formant (Mid Presence)' },
  { value: '02 PIT Detune', label: '02 PITCH Detune (Cosmic Vibrato)' },
  { value: '06 OVD Drive', label: '06 OVERDRIVE Drive (Harmonic Grit)' },
  { value: '10 DLY Time', label: '10 DELAY Time (Time Warp)' },
  { value: '10 DLY Feedback', label: '10 DELAY Feedback (Echo Wash)' },
];

const SOURCES = [
  { id: 'telemetry', label: '🛰️ TELEMETRY', badge: 'Kepler-186f' },
  { id: 'lfo1', label: '∿ LFO 1', badge: 'Sine' },
  { id: 'lfo2', label: '∿ LFO 2', badge: 'S&H' },
  { id: 'macro', label: '📈 MACRO RAMP', badge: '4 Bars' },
];

const cloneMatrix = (m) => JSON.parse(JSON.stringify(m));

const LFO1_WAVES = ['Sine', 'Triangle', 'Saw', 'Square'];
const LFO1_RATES = ['1/16', '1/8', '1/4', '1/2 bar', '1 bar', '2 bars'];
const LFO2_WAVES = ['Random S&H', 'Noise', 'Chaos'];
const LFO2_RATES = ['1/8 bar', '1/4 bar', '1 bar'];
const MACRO_CYCLES = ['1 bar', '2 bars', '4 bars', '8 bars', '16 bars'];
const MACRO_SHAPES = ['Ramp Up', 'Ramp Down', 'Triangle Swell'];

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const formatDepth = (d) => `${d > 0 ? '+' : ''}${d}%`;
// '#rrggbb' -> 'r,g,b' for rgba(var(--track-accent-rgb), a); falls back to the cyan default.
const hexToRgbTriplet = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return '34,211,238';
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};
const pad = (n) => String(n).padStart(2, '0');

const selectStyle = {
  background: 'rgba(0,0,0,0.3)',
  color: 'var(--text-main)',
  border: '1px solid var(--border)',
  borderRadius: 4,
  padding: '3px 6px',
  fontSize: '0.75rem',
  fontFamily: MONO,
  minWidth: 0,
};

const pillStyle = (on) => ({
  cursor: 'pointer',
  fontFamily: MONO,
  fontSize: '0.7rem',
  fontWeight: 700,
  padding: '2px 8px',
  borderRadius: 999,
  border: `1px solid ${on ? '#fbbf24' : 'var(--border)'}`,
  color: on ? '#fbbf24' : 'var(--text-muted, #94a3b8)',
  background: on ? 'rgba(251,191,36,0.1)' : 'transparent',
});

const sectionLabel = { color: 'var(--text-muted, #94a3b8)' };


// Chirp: oscillation that tightens in frequency and grows in amplitude left -> right (viewBox 400x80).
const CHIRP_PATH = (() => {
  const pts = [];
  for (let i = 0; i <= 240; i++) {
    const t = i / 240;
    const y = 40 - (6 + 28 * t) * Math.sin(2 * Math.PI * (2 * t + 4 * t * t));
    pts.push(`${i === 0 ? 'M' : 'L'}${(t * 400).toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
})();

const TELEMETRY_SCOPE_PATHS = {
  spikes: 'M0 70 L50 70 L60 8 L70 70 L150 70 L160 8 L170 70 L250 70 L260 8 L270 70 L350 70 L360 8 L370 70 L400 70',
  dip: 'M0 20 L90 20 C 120 20, 130 64, 200 64 C 270 64, 280 20, 310 20 L400 20',
  chirp: CHIRP_PATH,
  saw: 'M0 70 L100 10 L100 70 L200 10 L200 70 L300 10 L300 70 L400 10',
  slope: 'M0 40 L90 40 C 105 40, 110 68, 145 68 C 175 68, 185 40, 200 40 C 215 40, 225 12, 255 12 C 290 12, 295 40, 310 40 L400 40',
  ramp: 'M0 70 C 150 66, 300 40, 400 8',
};

const Scope = ({ sourceId, src, scopeType, scrubRatio = null }) => {
  const inv = src.polarity === 'invert';
  let d;
  if (sourceId === 'telemetry') d = TELEMETRY_SCOPE_PATHS[scopeType] || TELEMETRY_SCOPE_PATHS.dip;
  else if (sourceId === 'lfo1') {
    const w = src.waveform;
    if (w === 'Triangle') d = 'M0 40 L50 10 L150 70 L250 10 L350 70 L400 40';
    else if (w === 'Saw') d = 'M0 70 L100 10 L100 70 L200 10 L200 70 L300 10 L300 70 L400 10';
    else if (w === 'Square') d = 'M0 10 L100 10 L100 70 L200 70 L200 10 L300 10 L300 70 L400 70';
    else d = 'M0 40 C 25 0, 75 0, 100 40 S 175 80, 200 40 S 275 0, 300 40 S 375 80, 400 40';
  } else if (sourceId === 'lfo2') d = 'M0 40 L50 40 L50 15 L100 15 L100 62 L150 62 L150 28 L200 28 L200 70 L250 70 L250 20 L300 20 L300 50 L350 50 L350 12 L400 12';
  else if (src.shape === 'Ramp Down') d = 'M0 10 L400 70';
  else if (src.shape === 'Triangle Swell') d = 'M0 70 L200 10 L400 70';
  else d = 'M0 70 L400 10';
  return (
    <svg width="100%" height="100%" viewBox="0 0 400 80" preserveAspectRatio="none" role="img" aria-label="Source preview scope">
      <line x1="0" y1="40" x2="400" y2="40" stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
      <g transform={inv ? 'translate(0 80) scale(1 -1)' : undefined}>
        {sourceId === 'telemetry' && (scopeType === 'dip' || scopeType === 'spikes') && <path d={`${d} L400 80 L0 80 Z`} fill="var(--track-accent, #22d3ee)" opacity="0.12" />}
        <path d={d} fill="none" stroke="var(--track-accent, #22d3ee)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </g>
      <line x1="0" y1="0" x2="0" y2="80" stroke="#fbbf24" strokeWidth="1.5" vectorEffect="non-scaling-stroke">
        <animate attributeName="x1" values="0;400" dur="4s" repeatCount="indefinite" />
        <animate attributeName="x2" values="0;400" dur="4s" repeatCount="indefinite" />
      </line>
      {scrubRatio !== null && (
        <line data-slot="mod-lab-scrub-needle" x1={scrubRatio * 400} y1="0" x2={scrubRatio * 400} y2="80" stroke="#ffffff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
};

const Field = ({ label, children, labelWidth = 64 }) => (
  <label className="flex items-center gap-2 text-xs font-mono" style={{ color: 'var(--text-muted, #94a3b8)' }}>
    <span style={{ width: labelWidth, flexShrink: 0 }}>{label}</span>
    {children}
  </label>
);

export function ModulationLabView() {
  const selectedTrackId = useAppStore((s) => s.selectedTrackId);
  const tracks = useAppStore((s) => s.tracks);
  const activeTrack = (tracks || []).find((t) => t.id === selectedTrackId) || (tracks || [])[0];
  const activeColor = activeTrack?.color || TRACK_PALETTE[0];

  const [activeSourceId, setActiveSourceId] = useState('telemetry');
  const activeDataType = activeTrack?.dataType || 'pulsar-vela';
  const datasetConfig = getDatasetVectorConfig(activeDataType);
  const setTrackModulationMatrix = useAppStore((s) => s.setTrackModulationMatrix);
  const matrix = activeTrack?.modulationMatrix || datasetConfig.defaultMatrix;
  const [copied, setCopied] = useState(false);
  const setSelectedTrackId = useAppStore((s) => s.setSelectedTrackId);
  const copyModulationMatrix = useAppStore((s) => s.copyModulationMatrix);
  const [cloneTargetId, setCloneTargetId] = useState('');
  const idCounter = useRef(0);
  const draggingRef = useRef(false); // true while a MOD DEPTH fader is being dragged (store commit deferred)
  const amalgamationEnabled = useAppStore((s) => s.amalgamationEnabled);
  const toggleAmalgamationEnabled = useAppStore((s) => s.toggleAmalgamationEnabled);
  const scrubRef = useRef({ active: false, snap: null });
  const [scrubRatio, setScrubRatio] = useState(null);

  const resolveScrub = (e) => {
    const rect = e.currentTarget.getBoundingClientRect?.();
    const width = rect?.width || 1;
    const ratio = Math.max(0, Math.min(1, ((e.clientX || 0) - (rect?.left || 0)) / width));
    const s = useAppStore.getState();
    return computeScrubSnap(ratio, s.bpm, s.totalBars, Boolean(e.shiftKey));
  };
  const onScrubDown = (e) => {
    const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
    const snap = resolveScrub(e);
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch (err) { /* synthetic pointer */ }
    scrubRef.current = { active: true, snap };
    if (synth && synth.beginScrub) synth.beginScrub();
    setScrubRatio(snap.snappedRatio);
  };
  const onScrubMove = (e) => {
    if (!scrubRef.current.active) return;
    const snap = resolveScrub(e);
    scrubRef.current.snap = snap;
    setScrubRatio(snap.snappedRatio);
  };
  const onScrubEnd = (e) => {
    if (!scrubRef.current.active) return;
    const snap = (e.type === 'pointerup' ? resolveScrub(e) : null) || scrubRef.current.snap;
    scrubRef.current = { active: false, snap: null };
    try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch (err) { /* noop */ }
    const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
    if (synth && synth.commitSeek && snap) synth.commitSeek(snap.snappedSec);
    setScrubRatio(null);
  };

  const sourceBadge = (s) => (s.id === 'telemetry' ? datasetConfig.displayName : s.badge);
  const activeSource = SOURCES.find((s) => s.id === activeSourceId);
  const activeVector =
    datasetConfig.vectors.find((v) => v.id === matrix.telemetry.vectorId) || datasetConfig.vectors[0];
  const src = matrix[activeSourceId];
  const targets = src.targets;

  const patchSource = (patch) =>
    activeTrack && setTrackModulationMatrix(activeTrack.id, { ...matrix, [activeSourceId]: { ...matrix[activeSourceId], ...patch } });
  // Unique across remounts: derive from ids already present on this source.
  const nextId = () => {
    let id;
    do { id = `n${++idCounter.current}`; } while (targets.some((t) => t.id === id));
    return id;
  };
  const updateTarget = (id, patch) =>
    patchSource({ targets: targets.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  // Hot path: commit to the store, then push the new depth straight to the live attenuverter GainNode.
  const updateTargetDepth = (id, newDepth) => {
    const target = targets.find((t) => t.id === id);
    updateTarget(id, { depth: newDepth });
    const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
    if (activeTrack && target && synth && typeof synth.updateLiveModDepth === 'function') {
      synth.updateLiveModDepth(activeTrack.id, target.dest, target.muted ? 0 : newDepth, activeSourceId);
    }
  };
  const removeTarget = (id) => patchSource({ targets: targets.filter((t) => t.id !== id) });
  const addTarget = (dest = 'None') => {
    if (targets.length >= 10) return;
    const empty = dest !== 'None' && targets.find((t) => t.dest === 'None');
    if (empty) return patchSource({ targets: targets.map((t) => (t.id === empty.id ? { ...t, dest } : t)) });
    patchSource({ targets: [...targets, { id: nextId(), dest, depth: 0, muted: false }] });
  };

  const sel = (value, options, onChange, aria) => (
    <select aria-label={aria} value={value} onChange={(e) => onChange(e.target.value)} style={{ ...selectStyle, flex: 1 }}>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );

  const renderControls = () => {
    if (activeSourceId === 'telemetry') {
      return (
        <>
          <Field label="SEMANTIC VECTOR" labelWidth={116}>
            <select
              data-slot="mod-lab-vector-select"
              aria-label="Semantic vector"
              value={activeVector.id}
              onChange={(e) => patchSource({ vectorId: e.target.value })}
              style={{ ...selectStyle, flex: 1 }}
            >
              {datasetConfig.vectors.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="SLEW" labelWidth={116}>
            <input type="range" aria-label="Telemetry slew" min={0} max={100} value={src.slew} onChange={(e) => patchSource({ slew: Number(e.target.value) })} style={{ flex: 1, accentColor: 'var(--track-accent, #22d3ee)' }} />
            <span data-slot="mod-lab-slew-readout" className="font-bold" style={{ width: 52, textAlign: 'right', color: 'var(--text-main)' }}>{src.slew} ms</span>
          </Field>
          <Field label="POLARITY" labelWidth={116}>
            <button type="button" aria-pressed={src.polarity === 'norm'} onClick={() => patchSource({ polarity: 'norm' })} style={pillStyle(src.polarity === 'norm')}>NORMAL</button>
            <button type="button" aria-pressed={src.polarity === 'invert'} onClick={() => patchSource({ polarity: 'invert' })} style={pillStyle(src.polarity === 'invert')}>INVERT</button>
          </Field>
        </>
      );
    }
    if (activeSourceId === 'lfo1') {
      return (
        <>
          <Field label="WAVEFORM">{sel(src.waveform, LFO1_WAVES, (v) => patchSource({ waveform: v }), 'LFO 1 waveform')}</Field>
          <Field label="RATE">{sel(src.rate, LFO1_RATES, (v) => patchSource({ rate: v }), 'LFO 1 rate')}</Field>
        </>
      );
    }
    if (activeSourceId === 'lfo2') {
      return (
        <>
          <Field label="WAVEFORM">{sel(src.waveform, LFO2_WAVES, (v) => patchSource({ waveform: v }), 'LFO 2 waveform')}</Field>
          <Field label="RATE">{sel(src.rate, LFO2_RATES, (v) => patchSource({ rate: v }), 'LFO 2 rate')}</Field>
        </>
      );
    }
    return (
      <>
        <Field label="CYCLE">{sel(src.cycle, MACRO_CYCLES, (v) => patchSource({ cycle: v }), 'Macro cycle length')}</Field>
        <Field label="SHAPE">{sel(src.shape, MACRO_SHAPES, (v) => patchSource({ shape: v }), 'Macro shape')}</Field>
      </>
    );
  };

  return (
    <div
      data-slot="mod-lab-root"
      className="h-full overflow-y-auto flex flex-col gap-3 p-4"
      style={{ '--track-accent': activeColor, '--track-accent-rgb': hexToRgbTriplet(activeColor), color: 'var(--text-main)' }}
    >
      {/* Track signpost: confirms local track context */}
      <div
        data-slot="mod-lab-track-signpost"
        className="flex items-center justify-between px-3 py-1.5 rounded text-xs font-mono"
        style={{ border: '1px solid var(--border, #2d3748)', background: 'rgba(9, 9, 11, 0.7)', flexShrink: 0 }}
      >
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--track-accent, #22d3ee)' }} />
          <span className="font-bold tracking-wider" style={{ color: 'var(--track-accent, #22d3ee)' }}>
            TRACK {activeTrack?.id || 1}: {(datasetConfig?.displayName || activeTrack?.name || 'DATASET').toUpperCase()}
          </span>
          <span className="font-semibold" style={{ color: 'var(--text-muted, #94a3b8)' }}>//</span>
          <span className="font-semibold tracking-wider" style={{ color: 'var(--text-main)' }}>LOCAL MODULATION MATRIX</span>
        </div>
        <div className="flex items-center gap-3">
          {/* In-Lab Track Switcher */}
          <div className="flex items-center gap-1.5 bg-zinc-900/90 border border-zinc-700 rounded px-2 py-1">
            <span data-slot="mod-lab-track-swatch" className="w-2 h-2 rounded-full" style={{ background: activeColor }} />
            <span className="text-[10px] font-mono uppercase text-zinc-400">Track:</span>
            <select
              data-slot="mod-lab-track-select"
              aria-label="Active track"
              value={activeTrack?.id ?? ""}
              onChange={(e) => {
                const trackId = Number(e.target.value);
                if (trackId) setSelectedTrackId(trackId);
              }}
              className="bg-transparent text-xs font-mono font-bold focus:outline-none cursor-pointer"
              style={{ color: activeColor }}
            >
              {(tracks || []).map((t) => (
                <option key={t.id} value={t.id} className="bg-zinc-900 text-zinc-100" style={{ color: t.color }}>
                  {`● ${t.title || t.name || `Track ${t.id}`}`}
                </option>
              ))}
            </select>
          </div>

          {/* Matrix Replicator */}
          {(tracks || []).length > 1 && (
            <div className="flex items-center gap-1.5 bg-zinc-900/60 border border-zinc-800 rounded px-2 py-1">
              <span className="text-[10px] font-mono uppercase text-zinc-500">Clone to:</span>
              <select
                data-slot="mod-lab-clone-target-select"
                aria-label="Clone matrix target track"
                value={cloneTargetId}
                onChange={(e) => setCloneTargetId(e.target.value)}
                className="bg-transparent text-xs font-mono text-zinc-300 focus:outline-none cursor-pointer"
              >
                <option value="" disabled className="bg-zinc-900 text-zinc-500">Select Track</option>
                {(tracks || []).filter((t) => t.id !== activeTrack?.id).map((t) => (
                  <option key={t.id} value={t.id} className="bg-zinc-900 text-zinc-100">
                    {t.title || t.name || `Track ${t.id}`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-slot="mod-lab-clone-apply-btn"
                disabled={!cloneTargetId}
                onClick={() => {
                  if (!cloneTargetId || !activeTrack) return;
                  copyModulationMatrix(activeTrack.id, Number(cloneTargetId));
                  setCloneTargetId("");
                }}
                className="px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-zinc-800 hover:bg-zinc-700 text-cyan-300 border border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Apply ➔
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          data-slot="mod-lab-master-mute"
          onClick={() => {
            toggleAmalgamationEnabled();
            const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
            if (synth && synth.setAmalgamationMasterBypass) {
              synth.setAmalgamationMasterBypass(!amalgamationEnabled);
            }
          }}
          className={`px-3 py-1 text-xs font-mono font-bold rounded border transition-all ${
            amalgamationEnabled
              ? 'bg-cyan-950/40 border-cyan-500/60 text-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.2)]'
              : 'bg-zinc-900 border-zinc-700 text-zinc-400'
          }`}
        >
          {amalgamationEnabled ? '[ AMALGAMATION ACTIVE ]' : '[ LAB MUTED ]'}
        </button>
      </div>
      {/* Source selector tabs */}
      <div data-slot="mod-lab-source-tabs" role="tablist" aria-label="Modulation source" className="flex flex-wrap gap-2">
        {SOURCES.map((s) => {
          const on = s.id === activeSourceId;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={on}
              data-source={s.id}
              id={s.id === 'telemetry' ? 'source-tab-telemetry' : undefined}
              aria-label={s.id === 'telemetry' ? 'Telemetry Kinetic Modulation' : undefined}
              onClick={() => setActiveSourceId(s.id)}
              className={`${s.id === 'telemetry' ? 'px-4 py-2 text-sm font-bold tracking-wide' : 'px-3 py-1.5 text-xs font-bold'} rounded font-mono transition-all duration-150 ${
                on
                  ? 'border-2 border-[var(--track-accent)] bg-zinc-800/90 text-zinc-100 font-bold shadow-[0_0_12px_rgba(var(--track-accent-rgb,34,211,238),0.3)]'
                  : 'border border-zinc-700 hover:border-zinc-500 bg-zinc-900/90 text-zinc-400 hover:text-zinc-200 shadow-sm'
              }`}
              style={{ cursor: 'pointer' }}
            >
              [ {s.label} <span data-slot="mod-lab-tab-badge" style={{ fontWeight: 400, opacity: 0.8 }}>· {sourceBadge(s)}</span> ]
            </button>
          );
        })}
      </div>

      {/* Active source generator & shaping bay */}
      <section data-slot="mod-lab-source-bay" className="grid grid-cols-2 gap-3" style={{ height: 100 }}>
        <div
          data-slot="mod-lab-scope"
          onPointerDown={onScrubDown}
          onPointerMove={onScrubMove}
          onPointerUp={onScrubEnd}
          onPointerCancel={onScrubEnd}
          style={{ height: 100, boxSizing: 'border-box', border: '1px solid var(--border)', borderRadius: 4, background: 'rgba(0,0,0,0.35)', overflow: 'hidden', cursor: 'ew-resize', touchAction: 'none' }}
        >
          <Scope sourceId={activeSourceId} src={src} scopeType={activeVector.scopeType} scrubRatio={scrubRatio} />
        </div>
        <div data-slot="mod-lab-shaping-controls" className="flex flex-col justify-center gap-1.5" style={{ minWidth: 0 }}>
          {renderControls()}
        </div>
      </section>

      {/* Target dispatch bay */}
      <section className="flex flex-col gap-2">
        <div className="text-xs font-mono font-bold tracking-wider" style={sectionLabel}>TARGET DISPATCH BAY — ENGINES DRIVEN BY {activeSource.label}</div>
        {targets.length === 0 && (
          <div data-slot="mod-lab-empty" className="text-xs font-mono px-2 py-3 rounded text-left" style={{ border: '1px dashed var(--border)', color: 'var(--text-muted, #94a3b8)' }}>
            No modules currently assigned to this source. Click [+ Assign Target] below.
          </div>
        )}
        {targets.map((t, i) => (
          <div
            key={t.id}
            data-slot="mod-lab-target"
            data-target-id={t.id}
            className="flex flex-wrap items-center gap-2 px-2 py-1.5 rounded"
            style={{ border: '1px solid var(--border)', background: 'rgba(0,0,0,0.2)', opacity: t.muted ? 0.4 : 1, transition: 'opacity 150ms', fontFamily: MONO }}
          >
            <span data-slot="mod-lab-target-badge" className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 font-mono text-[11px] font-bold tracking-wider">TARGET {i + 1}</span>
            <select
              aria-label={`Target T${i + 1} destination`}
              value={t.dest}
              onChange={(e) => updateTarget(t.id, { dest: e.target.value })}
              style={{ ...selectStyle, flex: '1 1 150px' }}
            >
              <option value="None">None</option>
              {LIVE_TARGET_DESTINATIONS.map((o) => (
                <option
                  key={o.value}
                  value={o.value}
                  disabled={o.value !== t.dest && targets.some((x) => x.id !== t.id && x.dest === o.value)}
                >{o.label}</option>
              ))}
            </select>
            <div className="flex flex-col gap-0.5 min-w-[200px]" style={{ flex: '1 1 200px' }}>
              <div className="flex justify-between items-center text-[10px] font-mono text-zinc-400">
                <span className="uppercase tracking-wider font-semibold">MOD DEPTH</span>
                <span data-slot="mod-lab-depth-readout" className="font-bold" style={{ color: 'var(--track-accent, #22d3ee)' }}>{formatDepth(t.depth)}</span>
              </div>
              <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
                <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: -2, bottom: -2, width: 1, background: 'var(--text-muted, #94a3b8)', opacity: 0.6, pointerEvents: 'none' }} />
                <input
                  type="range"
                  aria-label={`Target T${i + 1} depth`}
                  min={-100}
                  max={100}
                  step={1}
                  defaultValue={t.depth}
                  key={`fader-${t.id}-${activeTrack?.id}-${activeSourceId}`}
                  onInput={(e) => {
                    // Live drag: direct AudioParam update only, no store write
                    const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
                    if (activeTrack && synth && typeof synth.updateLiveModDepth === 'function') {
                      synth.updateLiveModDepth(activeTrack.id, t.dest, t.muted ? 0 : Number(e.target.value), activeSourceId);
                    }
                    // Keep the numeric readout in sync while the store is untouched
                    const readout = e.target.closest('.flex-col')?.querySelector('[data-slot="mod-lab-depth-readout"]');
                    if (readout) readout.textContent = formatDepth(Number(e.target.value));
                  }}
                  onPointerDown={() => { draggingRef.current = true; }}
                  onPointerUp={(e) => {
                    // Commit to the store ONLY when the drag finishes
                    if (!draggingRef.current) return;
                    draggingRef.current = false;
                    updateTargetDepth(t.id, Number(e.target.value));
                  }}
                  onPointerCancel={() => { draggingRef.current = false; }}
                  onChange={(e) => {
                    // React fires onChange on every input tick: while dragging, skip the store; keyboard / programmatic changes commit
                    if (draggingRef.current) return;
                    updateTargetDepth(t.id, Number(e.target.value));
                  }}
                  onDoubleClick={() => updateTargetDepth(t.id, 0)}
                  style={{ width: '100%', accentColor: 'var(--track-accent, #22d3ee)' }}
                />
              </div>
            </div>
            <button type="button" aria-pressed={t.muted} onClick={() => {
              const nextMuted = !t.muted;
              updateTarget(t.id, { muted: nextMuted });
              const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
              if (activeTrack && synth && typeof synth.updateLiveModDepth === 'function') {
                // Muted -> depth 0; unmuted -> restore the target's depth
                synth.updateLiveModDepth(activeTrack.id, t.dest, nextMuted ? 0 : t.depth, activeSourceId);
              }
            }} style={pillStyle(t.muted)}>[MUTE]</button>
            <button type="button" aria-label={`Remove target T${i + 1}`} onClick={() => removeTarget(t.id)} style={pillStyle(false)}>[✕]</button>
          </div>
        ))}
        <div>
          <button
            type="button"
            data-slot="mod-lab-assign-target"
            onClick={() => addTarget()}
            disabled={targets.length >= 10}
            className="px-3 py-1 rounded text-xs font-mono font-bold transition-all duration-150 hover:brightness-125 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ border: '1px solid var(--track-accent, #22d3ee)', color: 'var(--track-accent, #22d3ee)', background: 'transparent', cursor: 'pointer' }}
          >
            [ + ASSIGN TARGET ]
          </button>
        </div>

        <div className="mt-2 pt-3 border-t border-cyan-500/20 flex items-center justify-between">
          <button
            type="button"
            data-slot="mod-lab-reset-defaults"
            className="px-3 py-1.5 rounded border border-zinc-700 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 text-xs font-mono flex items-center gap-1.5 transition-all duration-150"
            onClick={() => activeTrack && setTrackModulationMatrix(activeTrack.id, { ...matrix, [activeSourceId]: cloneMatrix(datasetConfig.defaultMatrix)[activeSourceId] })}
          >
            <span className="text-zinc-400">↺</span>
            <span>Reset Source Defaults</span>
          </button>

          <button
            type="button"
            data-slot="mod-lab-harvest-json"
            className={`px-3 py-1.5 rounded border text-xs font-mono flex items-center gap-1.5 transition-all duration-150 ${
              copied
                ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                : 'border-amber-500/40 bg-amber-950/20 hover:bg-amber-900/30 text-amber-300'
            }`}
            onClick={() => {
              const payload = {
                trackId: selectedTrackId || 'track-1',
                timestamp: new Date().toISOString(),
                modulationMatrix: activeTrack?.modulationMatrix || matrix,
              };
              try {
                const p = navigator.clipboard?.writeText(JSON.stringify(payload, null, 2));
                if (p && p.catch) p.catch(() => {});
              } catch (e) { /* clipboard unavailable */ }
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            <span>{copied ? '✔' : '📋'}</span>
            <span>{copied ? 'Copied to Clipboard!' : 'DEV: Harvest Preset JSON'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

export default ModulationLabView;
