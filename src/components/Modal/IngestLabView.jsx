import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { saveCustomDataset } from '../../store/customDatasetDb.js';
import { parseDatasetBuffer, createCustomDatasetId } from '../../dsp/dataset-intake.js';
import { ScratchpadSynth } from '../../dsp/scratchpad-synth.js';
import { applyConditioning } from '../../dsp/conditioning.js';
import { Tooltip } from '../Common/Tooltip.jsx';

const SMOOTHING_OPTIONS = [
  { value: 1, label: 'Off' },
  { value: 3, label: 'Low' },
  { value: 7, label: 'Med' },
  { value: 15, label: 'High' }
];
const REGISTER_OPTIONS = [
  { id: 'sub', label: 'Sub-Bass (30 - 120 Hz)' },
  { id: 'bass', label: 'Bass (60 - 240 Hz)' },
  { id: 'mid', label: 'Mid / Core (120 - 480 Hz)' },
  { id: 'treble', label: 'Treble / Flare (250 - 1000 Hz)' },
  { id: 'shimmer', label: 'Shimmer (500 - 2000 Hz)' }
];
const QUANTIZE_OPTIONS = [
  { id: 'continuous', label: 'Continuous' },
  { id: 'chromatic', label: 'Chromatic 12-TET' },
  { id: 'pentatonic', label: 'Minor Pentatonic' }
];

const ACCEPT = '.fits,.fit,.fts,.csv,.tsv,.txt';
const RESOLUTIONS = [1024, 2048, 4096];
const TIMBRES = [
  { id: 'sine', label: 'Pure Sub-Sine' },
  { id: 'bell', label: 'Harmonic Bell' },
  { id: 'click', label: 'Pulsar Click' }
];
const NOISE_THRESHOLD = 0.05;

// Deterministic PRNG so the demo curve is reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2048-point Kepler-style transit light curve (3 dips + noise + cosmic-ray spikes) as CSV bytes. */
function buildDemoKeplerBuffer() {
  const rand = mulberry32(22);
  const n = 2048;
  const lines = ['time,flux'];
  for (let i = 0; i < n; i++) {
    const t = 120 + (i / n) * 30; // days
    const phase = ((i / n) * 3) % 1;
    const d = Math.abs(phase - 0.5);
    let flux = 1.0;
    if (d < 0.05) flux -= 0.012 * Math.min(1, (0.05 - d) / 0.012); // trapezoid dip with ingress/egress
    flux += (rand() + rand() + rand() - 1.5) * 0.0012; // ~normal noise
    if (rand() < 0.004) flux += (rand() < 0.5 ? -1 : 1) * 0.01; // cosmic-ray spikes
    lines.push(`${t.toFixed(5)},${flux.toFixed(6)}`);
  }
  return new TextEncoder().encode(lines.join('\n')).buffer;
}

const panelStyle = { background: 'var(--panel-bg)', border: '1px solid var(--border)', color: 'var(--text-main)' };
const labelStyle = { color: 'var(--text-main)', opacity: 0.7 };
const inputStyle = { background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-main)' };

function StageHeader({ n, title }) {
  return (
    <div className="flex items-center gap-2 mb-2">
      <span
        className="text-xs font-mono font-bold px-1.5 py-0.5 rounded"
        style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
      >
        {n}
      </span>
      <span className="text-sm font-semibold uppercase tracking-wide" style={{ color: 'var(--text-main)' }}>
        {title}
      </span>
    </div>
  );
}

function Toggle({ checked, onChange, label, hint, dataSlot }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      title={hint}
      data-slot={dataSlot}
      className="flex items-center gap-2 px-2 py-1.5 rounded text-sm font-mono text-left"
      style={{
        border: `1px solid ${checked ? 'var(--accent)' : 'var(--border)'}`,
        background: checked ? 'var(--accent-soft)' : 'transparent',
        color: 'var(--text-main)'
      }}
    >
      <span style={{ color: checked ? 'var(--accent)' : 'var(--text-main)', opacity: checked ? 1 : 0.6 }}>
        {checked ? '[x]' : '[ ]'}
      </span>
      <span>{label}</span>
    </button>
  );
}

export function IngestLabView({ onInducted }) {
  const registerCustomDataset = useAppStore((s) => s.registerCustomDataset);
  const setTrackDataType = useAppStore((s) => s.setTrackDataType);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);

  const [source, setSource] = useState(null); // { name, buffer }
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [clip, setClip] = useState(true);
  const [invert, setInvert] = useState(true);
  const [resolution, setResolution] = useState(2048);
  const [timbre, setTimbre] = useState('sine');
  const [auditioning, setAuditioning] = useState(false);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [sizzle, setSizzle] = useState('');
  const [facility, setFacility] = useState('');
  const [showStory, setShowStory] = useState(true);
  const [inducting, setInducting] = useState(false);
  const [detrend, setDetrend] = useState(false);
  const [smoothing, setSmoothing] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [sigma, setSigma] = useState(0); // Gaussian smoothing sigma (0 = Off .. 3)
  const [deltaMode, setDeltaMode] = useState(false); // sonify the rate of change (derivative) instead of absolute values
  const [register, setRegister] = useState('mid');
  const [quantize, setQuantize] = useState('continuous');
  const [auditionMode, setAuditionMode] = useState('B'); // 'A' = raw physics, 'B' = mastered
  const [volume, setVolume] = useState(() => Math.round(ScratchpadSynth.currentVolume * 100)); // audition volume 0..100 (default 50% / -6 dB; synced with the singleton on remount)

  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  // `diag` always runs with clipping on so the outlier count stays meaningful when the toggle is off.
  const processed = useMemo(() => {
    if (!source) return null;
    try {
      const diag = parseDatasetBuffer(source.name, source.buffer, { invert, targetLength: resolution });
      const result = clip
        ? diag
        : parseDatasetBuffer(source.name, source.buffer, { invert, targetLength: resolution, sigma: Infinity });
      return { diag, result, error: '' };
    } catch (err) {
      return { diag: null, result: null, error: err?.message || 'Failed to parse file.' };
    }
  }, [source, clip, invert, resolution]);

  const result = processed?.result || null;
  const diag = processed?.diag || null;
  // rawPoints is cached from intake; conditioning re-runs only on recipe changes (no file re-parse).
  const rawPoints = result?.points || null;
  const conditionedPoints = useMemo(
    () => (rawPoints ? applyConditioning(rawPoints, { detrend, smoothing, contrast, sigma, deltaMode }) : null),
    [rawPoints, detrend, smoothing, contrast, sigma, deltaMode]
  );
  const points = conditionedPoints; // induction payload
  const isRaw = auditionMode === 'A';
  const bypassClass = isRaw ? 'opacity-40 pointer-events-none' : '';
  const auditionPoints = isRaw ? rawPoints : conditionedPoints;
  const recipe = useMemo(
    () => ({ detrend, smoothing, contrast, sigma, deltaMode, register, quantize }),
    [detrend, smoothing, contrast, sigma, deltaMode, register, quantize]
  );
  const outlierRatio = diag && diag.originalCount > 0 ? diag.outlierCount / diag.originalCount : 0;
  const highNoise = outlierRatio > NOISE_THRESHOLD;

  const stopAudition = useCallback(() => {
    ScratchpadSynth.stopPreview();
    setAuditioning(false);
  }, []);

  const loadBuffer = useCallback((name, buffer) => {
    ScratchpadSynth.stopPreview();
    setAuditioning(false);
    setError('');
    setSource({ name, buffer });
    setTitle(name.replace(/\.[^.]+$/, ''));
  }, []);

  const handleFile = useCallback(async (file) => {
    if (!file) return;
    try {
      loadBuffer(file.name, await file.arrayBuffer());
    } catch (err) {
      setError(err?.message || 'Could not read file.');
    }
  }, [loadBuffer]);

  const loadDemo = useCallback(() => {
    loadBuffer('kepler_demo_transit.csv', buildDemoKeplerBuffer());
  }, [loadBuffer]);

  // Surface parse errors from the memoised pipeline.
  useEffect(() => {
    if (processed?.error) setError(processed.error);
    else if (processed) setError('');
  }, [processed]);

  // Live re-audition when the data or timbre changes while playing.
  useEffect(() => {
    if (auditioning && auditionPoints) ScratchpadSynth.playPreview(auditionPoints, { timbre, recipe, auditionMode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auditionPoints, timbre, recipe, auditionMode]);

  // Never leave preview audio behind.
  useEffect(() => () => ScratchpadSynth.stopPreview(), []);

  // 60 FPS preview canvas: normalised curve + playhead locked to ScratchpadSynth.getCurrentPhase().
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const accent = css.getPropertyValue('--accent').trim() || '#1ecbe1';
    const border = css.getPropertyValue('--border').trim() || '#2d3748';
    const textMain = css.getPropertyValue('--text-main').trim() || '#94a3b8';
    let raf = 0;
    const cache = { w: 0, h: 0, raw: null, cond: null };
    const buildPath = (data, w, h) => {
      const pad = 6;
      const p = new Path2D();
      for (let x = 0; x < w; x++) {
        const idx = Math.min(data.length - 1, Math.floor((x / Math.max(1, w - 1)) * (data.length - 1)));
        const y = pad + (1 - data[idx]) * (h - pad * 2);
        if (x === 0) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      return p;
    };

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2 + 0.5);
      ctx.lineTo(w, h / 2 + 0.5);
      ctx.stroke();

      if (conditionedPoints && conditionedPoints.length > 1) {
        // Path2D objects are precomputed and only rebuilt when the canvas size changes.
        if (cache.w !== w || cache.h !== h) {
          cache.w = w;
          cache.h = h;
          cache.raw = rawPoints && rawPoints.length > 1 ? buildPath(rawPoints, w, h) : null;
          cache.cond = buildPath(conditionedPoints, w, h);
        }
        ctx.lineWidth = 1;
        if (cache.raw) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = textMain;
          ctx.stroke(cache.raw);
          ctx.restore();
        }
        ctx.strokeStyle = accent;
        ctx.stroke(cache.cond);

        if (ScratchpadSynth.isPlaying) {
          const px = Math.round(ScratchpadSynth.getCurrentPhase() * w) + 0.5;
          ctx.strokeStyle = textMain;
          ctx.beginPath();
          ctx.moveTo(px, 0);
          ctx.lineTo(px, h);
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [rawPoints, conditionedPoints]);

  const toggleAudition = () => {
    if (!auditionPoints) return;
    if (auditioning) {
      stopAudition();
    } else {
      ScratchpadSynth.playPreview(auditionPoints, { timbre, recipe, auditionMode });
      setAuditioning(true);
    }
  };

  const induct = async () => {
    if (!points || !source || inducting) return;
    setInducting(true);
    try {
      const id = createCustomDatasetId();
      const metadata = {
        title: title.trim() || source.name,
        desc: notes.trim() || `${result.detectedFormat} \u00b7 ${result.originalCount} obs`,
        points: points.length,
        format: result.detectedFormat,
        dateAdded: new Date().toISOString(),
        recipe: { detrend, smoothing, contrast, sigma, deltaMode, register, quantize },
        ...(sizzle.trim() ? { sizzle: sizzle.trim() } : {}),
        ...(facility.trim() ? { facility: facility.trim() } : {})
      };
      await saveCustomDataset(id, metadata, points);
      registerCustomDataset({ id, ...metadata });
      const { tracks, selectedTrackId } = useAppStore.getState();
      const activeTrack = (tracks || []).find((t) => t.id === selectedTrackId) || (tracks || [])[0];
      if (activeTrack) setTrackDataType(activeTrack.id, id);
      setSearchQuery('');
      stopAudition();
      if (onInducted) onInducted(id);
    } catch (err) {
      setError(err?.message || 'Induction failed.');
    } finally {
      setInducting(false);
    }
  };

  const fmt = (v) => (Number.isFinite(v) ? Number(v.toPrecision(6)).toString() : '\u2014');


  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
      {/* STAGE 1: DROPZONE */}
      <section className="rounded p-3" style={panelStyle}>
        <StageHeader n="1" title="Dropzone" />
        <div
          className="flex flex-col items-center justify-center gap-2 py-4 rounded cursor-pointer text-center"
          style={{
            border: `1px dashed ${dragOver ? 'var(--accent)' : 'var(--border)'}`,
            background: dragOver ? 'var(--accent-soft)' : 'transparent'
          }}
          onClick={() => fileInputRef.current && fileInputRef.current.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFile(e.dataTransfer.files && e.dataTransfer.files[0]);
          }}
        >
          <div className="text-sm font-mono">
            {source ? `\u25cf ${source.name}` : 'Drop .fits / .csv / .tsv / .txt here, or click to browse'}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => { handleFile(e.target.files && e.target.files[0]); e.target.value = ''; }}
          />
        </div>
        <button
          type="button"
          className="mt-2 text-sm font-mono px-2 py-1 rounded"
          style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
          onClick={loadDemo}
        >
          [ {'\u26a1'} Load Demo Kepler Transit Data ] (.csv)
        </button>
        {error && (
          <div className="mt-2 text-sm font-mono" style={{ color: '#ffb74d' }}>{'\u26a0'} {error}</div>
        )}
      </section>

      {/* STAGE 2: VIABILITY */}
      <section className="rounded p-3" style={panelStyle}>
        <StageHeader n="2" title="Viability Readout" />
        {diag ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm font-mono">
            <div><span style={labelStyle}>Format: </span>{diag.detectedFormat}</div>
            <div><span style={labelStyle}>Observations: </span>{diag.originalCount}</div>
            <div><span style={labelStyle}>Time col: </span>{diag.timeColumn || '\u2014'}</div>
            <div><span style={labelStyle}>Flux col: </span>{diag.primaryColumn || '\u2014'}</div>
            <div>
              <span style={labelStyle}>Dynamic range: </span>{fmt(diag.dynamicRange.min)} .. {fmt(diag.dynamicRange.max)}
            </div>
            <div>
              <span style={labelStyle}>3σ outliers: </span>{diag.outlierCount} ({(outlierRatio * 100).toFixed(1)}%)
            </div>
            <div className="col-span-2 mt-1">
              <span
                className="px-2 py-0.5 rounded font-bold"
                style={{
                  border: `1px solid ${highNoise ? '#ffb74d' : '#66bb6a'}`,
                  color: highNoise ? '#ffb74d' : '#66bb6a'
                }}
              >
                {highNoise ? '[ HIGH NOISE ]' : '[ VIABLE ]'}
              </span>
            </div>
          </div>
        ) : (
          <div className="text-sm font-mono" style={labelStyle}>Awaiting data...</div>
        )}
      </section>


      {/* STAGE 3: TRANSFORMS */}
      <section className="rounded p-3" style={panelStyle}>
        <StageHeader n="3" title="Transformation Controls" />
        <div className="flex flex-wrap items-center gap-2">
          <Toggle checked={clip} onChange={setClip} label="3σ Sigma-Clipping" hint="Removes cosmic-ray spikes" />
          <Toggle checked={invert} onChange={setInvert} label="Polar Inversion" hint="Flips transit dips into positive peaks" />
          <div className={`flex flex-col gap-1 ${bypassClass}`} data-slot="ingest-bypass-delta" aria-disabled={isRaw}>
            <span className="text-xs font-mono uppercase" style={labelStyle}>DERIVATIVE MODE (Δ)</span>
            <Toggle checked={deltaMode} onChange={setDeltaMode} label="Delta Mode (Δ Rate of Change)" hint="Sonifies derivatives (change between points) instead of absolute values; ideal for slow phenomena like thermal drift" dataSlot="ingest-delta-toggle" />
          </div>
          <label className="flex items-center gap-2 text-sm font-mono">
            <span style={labelStyle}>Resolution</span>
            <select
              className="px-2 py-1 rounded text-sm"
              style={inputStyle}
              value={resolution}
              onChange={(e) => setResolution(Number(e.target.value))}
            >
              {RESOLUTIONS.map((r) => (
                <option key={r} value={r} style={{ background: 'var(--panel-bg)' }}>{r} pts</option>
              ))}
            </select>
          </label>
        </div>
        {isRaw && (
          <div
            data-slot="ingest-bypass-badge"
            className="mt-3 inline-block text-xs font-mono font-bold px-2 py-0.5 rounded"
            style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
          >
            BYPASS — RAW: all Ingest DSP muted (C0 Conductor only)
          </div>
        )}
        <div className={`grid grid-cols-2 gap-2 mt-3 ${bypassClass}`} data-slot="ingest-bypass-conditioning" aria-disabled={isRaw}>
          <div className="flex flex-col gap-1 text-sm font-mono">
            <span className="uppercase" style={labelStyle}>AUTO-DETREND</span>
            <Toggle checked={detrend} onChange={setDetrend} label="Auto-Detrend" hint="Subtract least-squares linear drift" />
          </div>
          <div className="flex flex-col gap-1 text-sm font-mono">
            <span className="uppercase" style={labelStyle}>JITTER SMOOTHING</span>
            <div className="flex gap-1">
              {SMOOTHING_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className="flex-1 px-1 py-1 rounded"
                  style={{
                    border: `1px solid ${smoothing === o.value ? 'var(--accent)' : 'var(--border)'}`,
                    color: smoothing === o.value ? 'var(--accent)' : 'var(--text-main)',
                    background: smoothing === o.value ? 'var(--accent-soft)' : 'transparent'
                  }}
                  onClick={() => setSmoothing(o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span className="uppercase" style={labelStyle}>
              GAUSSIAN SMOOTHING (σ): {sigma.toFixed(1)} <Tooltip tip="Applies σ-weighted Gaussian smoothing to the conditioned data. 0 = Off (no blur); higher values = stronger smoothing (reduces high-frequency noise, creates softer transitions)." />
            </span>
            <input
              type="range"
              min="0"
              max="3"
              step="0.1"
              value={sigma}
              data-slot="ingest-sigma-fader"
              style={{ accentColor: 'var(--accent)' }}
              onChange={(e) => setSigma(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span className="uppercase" style={labelStyle}>DYNAMIC CONTRAST: {contrast.toFixed(1)}x</span>
            <input
              type="range"
              min="1"
              max="8"
              step="0.1"
              value={contrast}
              style={{ accentColor: 'var(--accent)' }}
              onChange={(e) => setContrast(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span className="uppercase" style={labelStyle}>
              REGISTER / OCTAVE BAND <Tooltip tip="Maps your data into different frequency ranges: Sub-Bass for deep rumbles, Mid for core melodies, Shimmer for high sparkles." />
            </span>
            <select className="px-2 py-1 rounded text-sm" style={inputStyle} value={register} onChange={(e) => setRegister(e.target.value)}>
              {REGISTER_OPTIONS.map((o) => (
                <option key={o.id} value={o.id} style={{ background: 'var(--panel-bg)' }}>{o.label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span className="uppercase" style={labelStyle}>PITCH QUANTIZATION</span>
            <select className="px-2 py-1 rounded text-sm" style={inputStyle} value={quantize} onChange={(e) => setQuantize(e.target.value)}>
              {QUANTIZE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id} style={{ background: 'var(--panel-bg)' }}>{o.label}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* STAGE 4: AUDITION */}
      <section className="rounded p-3 sticky top-0 z-10 bg-[var(--panel-bg)] pb-2" style={panelStyle}>
        <StageHeader n="4" title="Audition Sandbox" />
        <canvas
          ref={canvasRef}
          className="w-full rounded"
          style={{ height: 120, border: '1px solid var(--border)', display: 'block' }}
        />
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <button
            type="button"
            disabled={!points}
            className="text-sm font-mono font-bold px-3 py-1.5 rounded"
            style={{
              border: '1px solid var(--accent)',
              color: 'var(--accent)',
              background: auditioning ? 'var(--accent-soft)' : 'transparent',
              opacity: points ? 1 : 0.4
            }}
            data-slot="ingest-audition-toggle"
            onClick={toggleAudition}
          >
            {auditioning ? '[ \u25a0 STOP ]' : '[ \u25b6 AUDITION ]'}
          </button>
          <label className={`flex flex-col gap-0.5 text-xs font-mono ${bypassClass}`} data-slot="ingest-bypass-timbre" aria-disabled={isRaw}>
            <span className="uppercase" style={labelStyle}>TIMBRE PREVIEW</span>
            <select
              className="px-2 py-1 rounded text-sm font-mono"
              style={inputStyle}
              value={timbre}
              disabled={isRaw}
              onChange={(e) => setTimbre(e.target.value)}
            >
              {TIMBRES.map((t) => (
                <option key={t.id} value={t.id} style={{ background: 'var(--panel-bg)' }}>{t.label}</option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-1 text-xs font-mono" title="Instantly audition raw vs. conditioned audio">
            <span style={labelStyle}>Audition:</span>
            {[
              { id: 'A', label: '(A) RAW' },
              { id: 'B', label: '(B) MASTERED' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                data-slot={m.id === 'A' ? 'ingest-audition-a' : 'ingest-audition-b'}
                className="px-2 py-1 rounded"
                style={{
                  border: `1px solid ${auditionMode === m.id ? 'var(--accent)' : 'var(--border)'}`,
                  color: auditionMode === m.id ? 'var(--accent)' : 'var(--text-main)',
                  background: auditionMode === m.id ? 'var(--accent-soft)' : 'transparent'
                }}
                onClick={() => setAuditionMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-mono" style={labelStyle}>Isolated preview bus (bypasses master)</span>
        </div>
        <div className="flex items-center gap-2 mt-2" title="Audition volume (double-click to reset to 50%)">
          <span className="text-xs text-[var(--text-dim)] font-mono">VOL</span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={volume}
            aria-label="Audition volume"
            className="w-32"
            style={{ accentColor: 'var(--accent)' }}
            onChange={(e) => {
              const vol = Number(e.target.value);
              setVolume(vol);
              ScratchpadSynth.setPreviewVolume(vol / 100);
            }}
            onDoubleClick={() => {
              setVolume(50);
              ScratchpadSynth.setPreviewVolume(0.5);
            }}
          />
          <span
            className="text-xs font-mono px-1.5 py-0.5 rounded min-w-[2.75rem] text-center"
            style={{ border: '1px solid var(--border)', color: 'var(--text-main)' }}
          >
            {volume}%
          </span>
        </div>
      </section>

      {/* STAGE 5: INDUCTION */}
      <section className="rounded p-3" style={panelStyle}>
        <StageHeader n="5" title="Induction Bar" />
        <div className="flex flex-col gap-2">
          <input
            type="text"
            className="w-full px-2 py-1 rounded text-sm font-mono"
            style={inputStyle}
            placeholder="Dataset title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="text"
            className="w-full px-2 py-1 rounded text-sm font-mono"
            style={inputStyle}
            placeholder="Short summary (e.g. Exoplanet transit in Cygnus)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button
            type="button"
            data-slot="ingest-story-toggle"
            className="text-left text-xs font-mono"
            style={{ color: 'var(--accent)' }}
            aria-expanded={showStory}
            onClick={() => setShowStory((v) => !v)}
          >
            {showStory ? '[ - ]' : '[ + ]'} Optional: Tell the story of this dataset — origin, interesting facts, etc.
          </button>
          {showStory && (
            <div className="flex flex-col gap-2">
              <input
                type="text"
                data-slot="ingest-facility"
                className="w-full px-2 py-1 rounded text-sm font-mono"
                style={inputStyle}
                placeholder="Telescope / observatory (optional)"
                value={facility}
                onChange={(e) => setFacility(e.target.value)}
              />
              <label className="text-xs font-mono" style={labelStyle} htmlFor="ingest-sizzle">
                Optional: Tell the story of this dataset — origin, interesting facts, etc.
              </label>
              <textarea
                id="ingest-sizzle"
                data-slot="ingest-sizzle"
                rows={5}
                className="w-full px-2 py-1 rounded text-sm font-mono"
                style={inputStyle}
                placeholder="e.g. Recorded by Kepler during Campaign 12; measures orbital transit dips of a sub-Neptune candidate. Fun fact: The planet orbits an ultra-cool red dwarf star..."
                value={sizzle}
                onChange={(e) => setSizzle(e.target.value)}
              />
            </div>
          )}
          <button
            type="button"
            disabled={!points || inducting}
            className="text-sm font-mono font-bold px-3 py-2 rounded"
            style={{
              border: '1px solid var(--accent)',
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              opacity: points && !inducting ? 1 : 0.4
            }}
            data-slot="ingest-induct-btn"
            onClick={induct}
          >
            [ INDUCT TO OBSERVATORY ]
          </button>
        </div>
      </section>
    </div>
  );
}

export default IngestLabView;

