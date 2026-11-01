import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { saveCustomDataset } from '../../store/customDatasetDb.js';
import { parseDatasetBuffer, createCustomDatasetId } from '../../dsp/dataset-intake.js';
import { ScratchpadSynth } from '../../dsp/scratchpad-synth.js';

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
        className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
        style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
      >
        {n}
      </span>
      <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-main)' }}>
        {title}
      </span>
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      title={hint}
      className="flex items-center gap-2 px-2 py-1.5 rounded text-xs font-mono text-left"
      style={{
        border: `1px solid ${checked ? 'var(--accent)' : 'var(--border)'}`,
        background: checked ? 'rgba(0,229,255,0.08)' : 'transparent',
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
  const [inducting, setInducting] = useState(false);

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
  const points = result?.points || null;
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
    if (auditioning && points) ScratchpadSynth.playPreview(points, timbre);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, timbre]);

  // Never leave preview audio behind.
  useEffect(() => () => ScratchpadSynth.stopPreview(), []);

  // 60 FPS preview canvas: normalised curve + playhead locked to ScratchpadSynth.getCurrentPhase().
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const accent = css.getPropertyValue('--accent').trim() || '#00e5ff';
    const border = css.getPropertyValue('--border').trim() || '#333';
    let raf = 0;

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

      if (points && points.length > 1) {
        const pad = 6;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x < w; x++) {
          const idx = Math.min(points.length - 1, Math.floor((x / Math.max(1, w - 1)) * (points.length - 1)));
          const y = pad + (1 - points[idx]) * (h - pad * 2);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        if (ScratchpadSynth.isPlaying) {
          const px = Math.round(ScratchpadSynth.getCurrentPhase() * w) + 0.5;
          ctx.strokeStyle = '#ffffff';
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
  }, [points]);

  const toggleAudition = () => {
    if (!points) return;
    if (auditioning) {
      stopAudition();
    } else {
      ScratchpadSynth.playPreview(points, timbre);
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
        dateAdded: new Date().toISOString()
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
            background: dragOver ? 'rgba(0,229,255,0.08)' : 'transparent'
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
          <div className="text-xs font-mono">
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
          className="mt-2 text-xs font-mono px-2 py-1 rounded"
          style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
          onClick={loadDemo}
        >
          [ {'\u26a1'} Load Demo Kepler Transit Data ] (.csv)
        </button>
        {error && (
          <div className="mt-2 text-xs font-mono" style={{ color: '#ffb74d' }}>{'\u26a0'} {error}</div>
        )}
      </section>

      {/* STAGE 2: VIABILITY */}
      <section className="rounded p-3" style={panelStyle}>
        <StageHeader n="2" title="Viability Readout" />
        {diag ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono">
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
          <div className="text-xs font-mono" style={labelStyle}>Awaiting data...</div>
        )}
      </section>


      {/* STAGE 3: TRANSFORMS */}
      <section className="rounded p-3" style={panelStyle}>
        <StageHeader n="3" title="Transformation Controls" />
        <div className="flex flex-wrap items-center gap-2">
          <Toggle checked={clip} onChange={setClip} label="3σ Sigma-Clipping" hint="Removes cosmic-ray spikes" />
          <Toggle checked={invert} onChange={setInvert} label="Polar Inversion" hint="Flips transit dips into positive peaks" />
          <label className="flex items-center gap-2 text-xs font-mono">
            <span style={labelStyle}>Resolution</span>
            <select
              className="px-2 py-1 rounded text-xs"
              style={inputStyle}
              value={resolution}
              onChange={(e) => setResolution(Number(e.target.value))}
            >
              {RESOLUTIONS.map((r) => (
                <option key={r} value={r} style={{ background: '#0b0e14' }}>{r} pts</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* STAGE 4: AUDITION */}
      <section className="rounded p-3" style={panelStyle}>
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
            className="text-xs font-mono font-bold px-3 py-1.5 rounded"
            style={{
              border: '1px solid var(--accent)',
              color: 'var(--accent)',
              background: auditioning ? 'rgba(0,229,255,0.12)' : 'transparent',
              opacity: points ? 1 : 0.4
            }}
            onClick={toggleAudition}
          >
            {auditioning ? '[ \u25a0 STOP ]' : '[ \u25b6 AUDITION ]'}
          </button>
          <select
            className="px-2 py-1 rounded text-xs font-mono"
            style={inputStyle}
            value={timbre}
            onChange={(e) => setTimbre(e.target.value)}
          >
            {TIMBRES.map((t) => (
              <option key={t.id} value={t.id} style={{ background: '#0b0e14' }}>{t.label}</option>
            ))}
          </select>
          <span className="text-[10px] font-mono" style={labelStyle}>Isolated preview bus (bypasses master)</span>
        </div>
      </section>

      {/* STAGE 5: INDUCTION */}
      <section className="rounded p-3" style={panelStyle}>
        <StageHeader n="5" title="Induction Bar" />
        <div className="flex flex-col gap-2">
          <input
            type="text"
            className="w-full px-2 py-1 rounded text-xs font-mono"
            style={inputStyle}
            placeholder="Dataset title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="text"
            className="w-full px-2 py-1 rounded text-xs font-mono"
            style={inputStyle}
            placeholder="Optional notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button
            type="button"
            disabled={!points || inducting}
            className="text-xs font-mono font-bold px-3 py-2 rounded"
            style={{
              border: '1px solid var(--accent)',
              color: 'var(--accent)',
              background: 'rgba(0,229,255,0.1)',
              opacity: points && !inducting ? 1 : 0.4
            }}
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

