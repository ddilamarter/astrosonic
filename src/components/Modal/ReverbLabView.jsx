import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore, computeAcousticSizeScale } from '../../store/useAppStore.js';
import { getSharedIREngine, LAB_SPACES } from '../../dsp/ir-engine.js';
import { listCustomIRs } from '../../store/customIrDb.js';
import { getActiveSynthEngine } from '../../dsp/synth-engine.js';
import { ALG_PRESETS } from '../../constants/reverbPresets.js';
import { resolveAlgPresetKey } from '../../dsp/reverb-engine.js';

const DAMP_OPEN = 20000;
const ALG_SR = 44100;

/** Synthesizes a stereo AudioBuffer-like impulse for an algorithmic preset (decaying damped noise). */
function buildAlgImpulse(preset, decaySec, size) {
  const dur = Math.max(0.3, Math.min(10, decaySec * (preset?.decayMul ?? 1) * Math.sqrt(computeAcousticSizeScale(size))));
  const pre = Math.floor(((preset?.preDelayMs ?? 0) / 1000) * ALG_SR);
  const len = pre + Math.floor(dur * ALG_SR);
  const alpha = Math.max(0.05, Math.min(1, 1 - (preset?.dampMul ?? 0.5) * 0.9));
  const density = 0.35 + (Math.max(0, Math.min(100, size)) / 100) * 0.65;
  const chans = [new Float32Array(len), new Float32Array(len)];
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
  chans.forEach((d) => {
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / (len - pre);
      lp += alpha * (rnd() - lp);
      d[i] = lp * Math.exp(-6.9 * t) * (0.4 + density * 0.6) * (preset?.gain ?? 1);
    }
  });
  return {
    numberOfChannels: 2,
    length: len,
    sampleRate: ALG_SR,
    duration: len / ALG_SR,
    getChannelData: (c) => chans[c],
  };
}
const PEAK_COLS = 760;

const sectionCls = 'rounded border border-[var(--border)] bg-[var(--bg-color,#0d0f12)]/40 p-2.5 flex flex-col gap-2 min-w-0';
const labelCls = 'text-[10px] font-mono font-bold tracking-wider text-[var(--text-muted,#94a3b8)]';
const btnCls = 'px-3 h-8 rounded border border-[var(--border)] text-[11px] font-mono font-bold text-[var(--text-main)] hover:bg-white/10 cursor-pointer';

/** Per-column |peak| envelope of a buffer (max across channels). */
function computePeaks(buf, cols) {
  const peaks = new Float32Array(cols);
  if (!buf) return peaks;
  const step = Math.max(1, Math.floor(buf.length / cols));
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < cols; i++) {
      let m = 0;
      const o = i * step;
      for (let j = 0; j < step; j++) {
        const a = Math.abs(d[o + j] || 0);
        if (a > m) m = a;
      }
      if (m > peaks[i]) peaks[i] = m;
    }
  }
  return peaks;
}

export function ReverbLabView() {
  const tracks = useAppStore((s) => s.tracks);
  const selectedTrackId = useAppStore((s) => s.selectedTrackId);
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);

  const engine = useMemo(() => getSharedIREngine(), []);
  // Always target the active/selected track
  const target = (tracks || []).find((t) => t.id === selectedTrackId) || (tracks || [])[0];
  const rev = target?.mappingModules?.reverb || {};
  const color = target?.color || '#00e5ff';

  const [tab, setTab] = useState(rev.mode === 'alg' ? 'alg' : 'conv'); // 'conv' | 'alg'
  const isPlaying = useAppStore((s) => s.isPlaying);

  // Faders bind directly to the active track's mappingModules.reverb (bi-directional with the drawer)
  const preDelay = Math.min(250, Number(rev.preDelay ?? 12));
  const decay = Number(rev.decay ?? 1.4);
  const size = Number(rev.size ?? 35);
  const lowCut = Number(rev.lowCut ?? 150);
  const mix = Number(rev.mix ?? 25);
  const setParam = (key, val) => {
    if (target) updateTrackModule(target.id, 'reverb', key, val);
  };
  const algId = resolveAlgPresetKey(rev.preset);
  const algPreset = ALG_PRESETS.find((p) => p.id === algId) || ALG_PRESETS[0];

  // Draft (uncommitted) workbench state, seeded from the target track's committed reverb module
  const [irId, setIrId] = useState(rev.irId || 'deep_space');
  const [irName, setIrName] = useState(rev.irName || '');
  const [damp, setDamp] = useState(Number(rev.irDamp) || DAMP_OPEN);
  const [algDamp, setAlgDamp] = useState(Number(rev.damping) > 100 ? Math.min(DAMP_OPEN, Number(rev.damping)) : 6000);
  const [reverse, setReverse] = useState(Boolean(rev.irReverse));
  const [customs, setCustoms] = useState([]); // [{ id, name }]
  const [bufRev, setBufRev] = useState(0);    // bumps when an async buffer lands in the cache
  const [dragOver, setDragOver] = useState(false);
  const [status, setStatus] = useState('');

  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const auditionRef = useRef(null); // { src, ctx, startedAt }
  const peaksRef = useRef({ peaks: new Float32Array(PEAK_COLS), duration: 1 });
  const liveRef = useRef({ preDelay: 0, color });

  // Algorithmic impulse (synthesized from the active preset + decay/size)
  const algBuffer = useMemo(
    () => buildAlgImpulse(algPreset, decay, size),
    [algPreset, decay, size]
  );

  // Audition buffer: reverse applied here; damping is applied live by the lowpass node (no double filtering)
  const convAuditionBuffer = useMemo(
    () => engine.getShapedBuffer(irId, { damp: DAMP_OPEN, reverse, decay, size }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [engine, irId, reverse, decay, size, bufRev]
  );
  const auditionBuffer = tab === 'alg' ? algBuffer : convAuditionBuffer;
  const auditionBufferRef = useRef(auditionBuffer);
  auditionBufferRef.current = auditionBuffer;

  // Restore persisted custom IRs from the vault
  useEffect(() => {
    let alive = true;
    listCustomIRs().then((list) => { if (alive) setCustoms(list); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // Make sure the draft IR is in the cache (custom ids may need a vault restore)
  useEffect(() => {
    let alive = true;
    engine.ensureBuffer(irId).then(() => { if (alive) setBufRev((n) => n + 1); });
    return () => { alive = false; };
  }, [engine, irId]);

  // Shaped preview buffer (cached inside the engine)
  const convBuffer = useMemo(
    () => engine.getShapedBuffer(irId, { damp, reverse, decay, size }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [engine, irId, damp, reverse, decay, size, bufRev]
  );
  const buffer = tab === 'alg' ? algBuffer : convBuffer;

  const telemetry = useMemo(() => {
    if (!buffer) return null;
    let peak = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const d = buffer.getChannelData(c);
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > peak) peak = a;
      }
    }
    return { duration: buffer.duration, sampleRate: buffer.sampleRate, channels: buffer.numberOfChannels, peak };
  }, [buffer]);

  useEffect(() => {
    peaksRef.current = { peaks: computePeaks(buffer, PEAK_COLS), duration: buffer?.duration || 1 };
  }, [buffer]);
  const dampEff = tab === 'alg' ? algDamp : damp;
  liveRef.current = { preDelay, color, damp: dampEff, mix, lowCut };

  // Push fader changes into a running audition graph immediately
  useEffect(() => {
    const a = auditionRef.current;
    if (a?.handle) a.handle.update({ preDelay, damp: dampEff, mix, lowCut });
  }, [preDelay, dampEff, mix, lowCut]);

  // Swap the convolver impulse instantly when the space/preset changes (no commit required)
  useEffect(() => {
    const a = auditionRef.current;
    if (a?.handle && auditionBuffer) a.handle.setBuffer(auditionBuffer);
  }, [auditionBuffer]);

  // 60 FPS canvas: IR decay envelope + predelay gap + audition playhead
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const { peaks, duration } = peaksRef.current;
        const { preDelay: pd, color: col } = liveRef.current;
        const total = duration + pd / 1000;
        const pdX = (pd / 1000 / total) * w;
        let norm = 0.0001;
        for (let i = 0; i < peaks.length; i++) if (peaks[i] > norm) norm = peaks[i];
        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        for (let s = 0; s <= Math.ceil(total); s++) {
          const x = (s / total) * w;
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        ctx.stroke();
        if (pdX > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(0, 0, pdX, h);
        }
        ctx.strokeStyle = col;
        ctx.beginPath();
        const span = Math.max(1, w - pdX);
        for (let x = 0; x < span; x++) {
          const p = peaks[Math.min(peaks.length - 1, Math.floor((x / span) * peaks.length))] / norm;
          ctx.moveTo(pdX + x, h / 2 - p * (h * 0.46));
          ctx.lineTo(pdX + x, h / 2 + p * (h * 0.46));
        }
        ctx.stroke();
        const a = auditionRef.current;
        if (a) {
          const t = a.ctx.currentTime - a.startedAt;
          if (t >= 0 && t / total <= 1) {
            ctx.strokeStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo((t / total) * w, 0);
            ctx.lineTo((t / total) * w, h);
            ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---- Always-live in-situ audition (SynthEngine.createLabAudition) ----
  // While the lab is open and the transport is playing, the synth track-sum bus is tapped and streamed
  // through the active space in real time (wet tail only; dry keeps its normal path).
  function stopAudition() {
    const a = auditionRef.current;
    if (a) {
      try { a.handle.stop(); } catch (e) { /* noop */ }
      auditionRef.current = null;
    }
  }

  useEffect(() => {
    if (!isPlaying) { stopAudition(); return undefined; }
    let cancelled = false;
    (async () => {
      const irBuf = auditionBufferRef.current;
      if (!irBuf) return;
      const synth = getActiveSynthEngine();
      if (!synth) { setStatus('Audio engine not ready.'); return; }
      synth.initAudioContext();
      if (synth.audioCtx.state === 'suspended') await synth.audioCtx.resume();
      if (cancelled) return;
      stopAudition();
      const handle = synth.createLabAudition({ buffer: auditionBufferRef.current || irBuf, ...liveRef.current });
      if (!handle) return;
      auditionRef.current = { handle, ctx: handle.ctx, startedAt: handle.startedAt };
    })();
    return () => { cancelled = true; stopAudition(); };
  }, [isPlaying]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Custom WAV ingest ----
  const ingestFile = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.wav')) {
      setStatus('Please select a valid .wav impulse response.');
      return;
    }
    setStatus('Decoding...');
    try {
      const { id, name } = await engine.registerCustomIr(await file.arrayBuffer(), file.name);
      setCustoms((list) => [...list, { id, name }]);
      setIrId(id);
      setIrName(name);
      // Persist immediately (no commit step) so the custom IR survives reloads
      try {
        await engine.persistCustomIr(id, name);
      } catch (perr) {
        console.warn('[ReverbLab] Could not persist custom IR:', perr);
      }
      writeConv({ irId: id, irName: name });
      setStatus(`Loaded ${name}`);
    } catch (err) {
      console.error('[ReverbLab] IR decode failed:', err);
      setStatus('Error decoding file.');
    }
  };

  // ---- Pure in-situ WYSIWYG: every interaction writes straight to the active track's reverb module.
  // irRev forces the render pipeline to regenerate just that track. ----
  const writeConv = (extra = {}) => {
    if (!target) return;
    const w = (k, v) => updateTrackModule(target.id, 'reverb', k, v);
    w('mode', 'conv');
    Object.entries(extra).forEach(([k, v]) => w(k, v));
    w('irRev', Date.now());
  };

  const pickFactory = (space) => {
    const name = `${space.name} (${space.duration}s)`;
    setIrId(space.id);
    setIrName(name);
    writeConv({ irId: space.id, irName: name });
  };

  const pickCustom = (c) => {
    setIrId(c.id);
    setIrName(c.name);
    writeConv({ irId: c.id, irName: c.name });
  };

  const pickAlg = (p) => {
    if (!target) return;
    updateTrackModule(target.id, 'reverb', 'mode', 'alg');
    updateTrackModule(target.id, 'reverb', 'preset', p.id);
  };

  const switchTab = (id) => {
    setTab(id);
    if (!target) return;
    if (id === 'alg') {
      updateTrackModule(target.id, 'reverb', 'mode', 'alg');
      updateTrackModule(target.id, 'reverb', 'preset', algPreset.id);
    } else {
      writeConv({ irId, irName: irName || rev.irName || '' });
    }
  };

  const toggleReverse = () => {
    const next = !reverse;
    setReverse(next);
    writeConv({ irReverse: next, reverse: next });
  };

  const changeDamp = (hz) => {
    if (tab === 'alg') {
      setAlgDamp(hz);
      if (target) {
        updateTrackModule(target.id, 'reverb', 'mode', 'alg');
        updateTrackModule(target.id, 'reverb', 'damping', hz);
      }
    } else {
      setDamp(hz);
      writeConv({ irDamp: hz });
    }
  };

  const readouts = [
    ['DURATION', telemetry ? `${telemetry.duration.toFixed(2)} s` : '\u2014'],
    ['SAMPLE RATE', telemetry ? `${(telemetry.sampleRate / 1000).toFixed(1)} kHz` : '\u2014'],
    ['DYNAMIC PEAK', telemetry ? `${(20 * Math.log10(Math.max(telemetry.peak, 1e-6))).toFixed(1)} dB` : '\u2014'],
    ['CHANNELS', telemetry ? (telemetry.channels === 1 ? 'Mono' : 'Stereo') : '\u2014'],
  ];

  const faders = [
    { key: 'preDelay', label: 'PRE-DELAY', min: 0, max: 250, step: 1, value: preDelay, fmt: (v) => `${Math.round(v)} ms` },
    { key: 'decay', label: 'DECAY', min: 0.5, max: 10, step: 0.1, value: decay, fmt: (v) => `${Number(v).toFixed(1)} s` },
    { key: 'size', label: 'SIZE', min: 0, max: 100, step: 1, value: size, fmt: (v) => `${Math.round(v)}%` },
    { key: 'lowCut', label: 'LOW CUT', min: 20, max: 1000, step: 5, value: lowCut, fmt: (v) => `${Math.round(v)} Hz` },
    { key: 'mix', label: 'MIX', min: 0, max: 100, step: 1, value: mix, fmt: (v) => `${Math.round(v)}%` },
  ];

  const tabCls = (active) => `px-4 h-7 rounded border text-[11px] font-mono font-bold tracking-wider cursor-pointer ${active ? '' : 'hover:bg-white/10'}`;

  return (
    <div className="h-full flex flex-col min-h-0 text-[var(--text-main)]">
      {/* Zone 1: Header + engine tabs */}
      <div className="flex items-center gap-3 shrink-0 select-none px-3 pt-3 pb-2">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M3 12h2l2-6 3 12 3-9 2 5 2-2h4" />
        </svg>
        <span className="text-[13px] font-bold tracking-wide">REVERB LAB : ACOUSTIC BENCH &amp; SPACE DESIGNER</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0 select-none px-3 pb-2" role="tablist">
        {[['conv', 'CONVOLUTION'], ['alg', 'ALGORITHMIC']].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => switchTab(id)}
            className={tabCls(tab === id)}
            style={tab === id ? { borderColor: color, color, backgroundColor: `${color}1a` } : { borderColor: 'var(--border)', color: 'var(--text-main)' }}
          >
            [ {label} ]
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 grid grid-cols-2 grid-rows-1 gap-3 scrollbar-thin">
        {tab === 'conv' ? (
          /* Zone 2: IR Library & Ingest */
          <div className={sectionCls}>
            <span className={labelCls}>IR LIBRARY</span>
            <div className="grid grid-cols-1 gap-1.5">
              {LAB_SPACES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={irId === s.id}
                  onClick={() => pickFactory(s)}
                  className="flex items-center justify-between px-2.5 h-8 rounded border text-[11px] font-mono cursor-pointer hover:bg-white/10"
                  style={{ borderColor: irId === s.id ? color : 'var(--border)', color: irId === s.id ? color : 'var(--text-main)' }}
                >
                  <span>{s.icon} {s.name}</span>
                  <span className="opacity-70">({s.duration}s)</span>
                </button>
              ))}
              {customs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={irId === c.id}
                  onClick={() => pickCustom(c)}
                  className="flex items-center px-2.5 h-8 rounded border text-[11px] font-mono cursor-pointer hover:bg-white/10 truncate"
                  style={{ borderColor: irId === c.id ? color : 'var(--border)', color: irId === c.id ? color : 'var(--text-main)' }}
                >
                  {'\u{1F4C1}'} {c.name}
                </button>
              ))}
            </div>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); ingestFile(e.dataTransfer.files?.[0]); }}
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed rounded-md px-3 py-3 text-center cursor-pointer flex flex-col items-center justify-center gap-1"
              style={{ borderColor: dragOver ? color : `${color}80`, backgroundColor: dragOver ? `${color}22` : `${color}0a`, minHeight: 64 }}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".wav,audio/wav"
                className="hidden"
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => { ingestFile(e.target.files?.[0]); e.target.value = ''; }}
              />
              <span className="text-[10px] font-mono font-bold">{dragOver ? 'RELEASE TO LOAD' : 'DROP CUSTOM .WAV IMPULSE RESPONSE OR CLICK'}</span>
              {status && <span className="text-[10px] font-mono text-[var(--text-muted,#94a3b8)]">{status}</span>}
            </div>
          </div>
        ) : (
          /* Zone 2 (ALG): Algorithmic presets, same card styling as the IR library */
          <div className={sectionCls}>
            <span className={labelCls}>PRESETS</span>
            <div className="grid grid-cols-1 gap-1.5">
              {ALG_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={algPreset.id === p.id}
                  onClick={() => pickAlg(p)}
                  className="flex items-center justify-between px-2.5 h-8 rounded border text-[11px] font-mono cursor-pointer hover:bg-white/10"
                  style={{ borderColor: algPreset.id === p.id ? color : 'var(--border)', color: algPreset.id === p.id ? color : 'var(--text-main)' }}
                >
                  <span>{p.name}</span>
                  <span className="opacity-70">({p.preDelayMs}ms)</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 min-w-0">
          {/* Zone 3: Impulse Inspector */}
          <div className={sectionCls}>
            <span className={labelCls}>IMPULSE INSPECTOR</span>
            <canvas
              ref={canvasRef}
              width={PEAK_COLS}
              height={110}
              style={{ height: '110px' }}
              className="w-full h-[110px] rounded border border-[var(--border)] bg-[var(--bg-color,#0d0f12)]"
            />
            <div className="grid grid-cols-4 gap-1.5">
              {readouts.map(([k, v]) => (
                <div key={k} className="flex flex-col items-center rounded border border-[var(--border)] px-1 py-1.5">
                  <span className="text-[8px] font-mono tracking-wider text-[var(--text-muted,#94a3b8)]">{k}</span>
                  <span className="text-[11px] font-mono font-bold">{v}</span>
                </div>
              ))}
            </div>
            {/* Track-synced faders (same store keys as the drawer) */}
            <div className="flex flex-col gap-1.5">
              {faders.map(({ key, label, min, max, step, value, fmt }) => (
                <div key={key} className="flex items-center gap-2">
                  <span className="text-[10px] font-mono w-20">{label}</span>
                  <input
                    type="range"
                    data-slot="lab-fader"
                    data-param-key={key}
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    style={{ accentColor: color }}
                    onChange={(e) => setParam(key, Number(e.target.value))}
                    className="flex-1 h-1.5 cursor-pointer"
                  />
                  <span className="text-[10px] font-mono w-14 text-right">{fmt(value)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Zone 4: Acoustic Shaping */}
          <div className={sectionCls}>
            <span className={labelCls}>ACOUSTIC SHAPING</span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono w-20">DAMPING</span>
              <input type="range" data-slot="lab-damping" min="1000" max={DAMP_OPEN} step="250" value={dampEff} style={{ accentColor: color }}
                onChange={(e) => changeDamp(Number(e.target.value))} className="flex-1 h-1.5 cursor-pointer" />
              <span className="text-[10px] font-mono w-14 text-right">{dampEff >= DAMP_OPEN ? 'OPEN' : `${(dampEff / 1000).toFixed(1)}k`}</span>
            </div>
            {tab === 'conv' && (
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" role="switch" aria-checked={reverse} onClick={toggleReverse} className={btnCls}
                  style={reverse ? { borderColor: color, color } : undefined}>
                  [ REVERSE IR: {reverse ? 'ON' : 'OFF'} ]
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ReverbLabView;