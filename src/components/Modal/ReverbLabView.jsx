import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { getSharedIREngine, LAB_SPACES } from '../../dsp/ir-engine.js';
import { listCustomIRs } from '../../store/customIrDb.js';

const DAMP_OPEN = 20000;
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

/** Apply predelay / damping (lowpass Hz) / equal-power mix to audition nodes, smoothly. */
function applyAuditionParams({ delay, lp, wet, dry }, ctx, { preDelay, damp, mix }) {
  const t = ctx.currentTime;
  const theta = (Math.max(0, Math.min(100, mix)) / 100) * (Math.PI / 2);
  const hz = Math.max(800, Math.min(DAMP_OPEN, Number(damp) || DAMP_OPEN));
  delay.delayTime.setTargetAtTime(Math.max(0, Math.min(1, preDelay / 1000)), t, 0.01);
  lp.frequency.setTargetAtTime(hz, t, 0.01);
  dry.gain.setTargetAtTime(Math.cos(theta), t, 0.01);
  wet.gain.setTargetAtTime(Math.sin(theta) * 0.8, t, 0.01);
}

export function ReverbLabView() {
  const tracks = useAppStore((s) => s.tracks);
  const selectedTrackId = useAppStore((s) => s.selectedTrackId);
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  const closeFloatingLab = useAppStore((s) => s.closeFloatingLab);

  const engine = useMemo(() => getSharedIREngine(), []);
  const [targetId, setTargetId] = useState(selectedTrackId);
  const target = (tracks || []).find((t) => t.id === targetId) || (tracks || [])[0];
  const rev = target?.mappingModules?.reverb || {};
  const color = target?.color || '#00e5ff';

  // Draft (uncommitted) workbench state, seeded from the target track's committed reverb module
  const [irId, setIrId] = useState(rev.irId || 'deep_space');
  const [irName, setIrName] = useState(rev.irName || '');
  const [preDelay, setPreDelay] = useState(Math.min(250, Number(rev.preDelay) || 0));
  const [damp, setDamp] = useState(Number(rev.irDamp) || DAMP_OPEN);
  const [reverse, setReverse] = useState(Boolean(rev.irReverse));
  const [mix, setMix] = useState(Number(rev.mix ?? 30));
  const [customs, setCustoms] = useState([]); // [{ id, name }]
  const [bufRev, setBufRev] = useState(0);    // bumps when an async buffer lands in the cache
  const [dragOver, setDragOver] = useState(false);
  const [status, setStatus] = useState('');
  const [auditioning, setAuditioning] = useState(false);

  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const auditionRef = useRef(null); // { src, ctx, startedAt }
  const peaksRef = useRef({ peaks: new Float32Array(PEAK_COLS), duration: 1 });
  const liveRef = useRef({ preDelay: 0, color });

  // NOTE: the workbench draft is intentionally decoupled from the target track selector.
  // Changing targetId only changes the commit destination; staged IR and sliders persist.

  // Audition buffer: reverse applied here; damping is applied live by the lowpass node (no double filtering)
  const auditionBuffer = useMemo(
    () => engine.getShapedBuffer(irId, { damp: DAMP_OPEN, reverse }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [engine, irId, reverse, bufRev]
  );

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
  const buffer = useMemo(
    () => engine.getShapedBuffer(irId, { damp, reverse }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [engine, irId, damp, reverse, bufRev]
  );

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
  liveRef.current = { preDelay, color, damp, mix };

  // Push slider changes into a running audition graph immediately
  useEffect(() => {
    const a = auditionRef.current;
    if (a?.nodes) applyAuditionParams(a.nodes, a.ctx, { preDelay, damp, mix });
  }, [preDelay, damp, mix]);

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

  // ---- Isolated audition scratchpad: Dirac click -> predelay -> ConvolverNode -> destination ----
  // Runs on the IR engine's own AudioContext (never the synth master bus), so there is zero bleed.
  function stopAudition() {
    const a = auditionRef.current;
    if (a) {
      try { a.src.onended = null; a.src.stop(); } catch (e) { /* already stopped */ }
      try { a.src.disconnect(); a.out.disconnect(); } catch (e) { /* noop */ }
      auditionRef.current = null;
    }
    setAuditioning(false);
  }

  const startAudition = async () => {
    stopAudition();
    const irBuf = auditionBuffer || buffer;
    if (!irBuf) return;
    engine.initContext();
    const ctx = engine.audioCtx;
    if (ctx.state === 'suspended') await ctx.resume();

    const click = ctx.createBuffer(1, 64, ctx.sampleRate);
    click.getChannelData(0)[0] = 1.0; // dry Dirac impulse
    const src = ctx.createBufferSource();
    src.buffer = click;

    const convolver = ctx.createConvolver();
    convolver.buffer = irBuf;
    const delay = ctx.createDelay(1.0);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const wet = ctx.createGain();
    const dry = ctx.createGain();
    const out = ctx.createGain();
    out.gain.value = 0.7;
    applyAuditionParams({ delay, lp, wet, dry }, ctx, liveRef.current);

    // Dry: src -> dry -> out ; Wet: src -> delay -> convolver -> lowpass -> wet -> out
    src.connect(dry);
    dry.connect(out);
    src.connect(delay);
    delay.connect(convolver);
    convolver.connect(lp);
    lp.connect(wet);
    wet.connect(out);
    out.connect(ctx.destination);

    src.onended = () => {
      // Let the tail ring out before releasing the graph
      setTimeout(() => {
        if (auditionRef.current && auditionRef.current.src === src) stopAudition();
      }, (irBuf.duration + liveRef.current.preDelay / 1000) * 1000 + 50);
    };
    auditionRef.current = { src, out, ctx, startedAt: ctx.currentTime, nodes: { delay, lp, wet, dry } };
    src.start();
    setAuditioning(true);
  };

  useEffect(() => () => stopAudition(), []); // eslint-disable-line react-hooks/exhaustive-deps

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
      setStatus(`Loaded ${name}`);
    } catch (err) {
      console.error('[ReverbLab] IR decode failed:', err);
      setStatus('Error decoding file.');
    }
  };

  const pickFactory = (space) => {
    setIrId(space.id);
    setIrName(`${space.name} (${space.duration}s)`);
  };

  // ---- Commit: write to the target track's reverb module (each write is a store update; the render
  // pipeline coalesces them into one regeneration of just that track). irRev forces regeneration. ----
  const commit = async () => {
    if (!target) return;
    const space = LAB_SPACES.find((s) => s.id === irId);
    const name = space ? `${space.name} (${space.duration}s)` : (irName || customs.find((c) => c.id === irId)?.name || 'Custom IR');
    // Custom .wav IRs are written into IndexedDB (AstroSonicIrVault.custom_irs) at commit time
    if (!space) {
      try {
        await engine.persistCustomIr(irId, name);
      } catch (err) {
        console.warn('[ReverbLab] Could not persist custom IR:', err);
      }
    }
    const w = (k, v) => updateTrackModule(target.id, 'reverb', k, v);
    w('mode', 'conv');
    w('irId', irId);
    w('irName', name);
    w('preDelay', preDelay);
    w('irPreDelay', preDelay);
    w('mix', mix);
    w('irDamp', damp);
    w('irReverse', reverse);
    w('reverse', reverse);
    w('irRev', Date.now());
    closeFloatingLab();
  };


  const readouts = [
    ['DURATION', telemetry ? `${telemetry.duration.toFixed(2)} s` : 'â€”'],
    ['SAMPLE RATE', telemetry ? `${(telemetry.sampleRate / 1000).toFixed(1)} kHz` : 'â€”'],
    ['DYNAMIC PEAK', telemetry ? `${(20 * Math.log10(Math.max(telemetry.peak, 1e-6))).toFixed(1)} dB` : 'â€”'],
    ['CHANNELS', telemetry ? (telemetry.channels === 1 ? 'Mono' : 'Stereo') : 'â€”'],
  ];

  return (
    <div className="h-full flex flex-col gap-2 p-3 overflow-y-auto text-[var(--text-main)]">
      {/* Zone 1: Header / Engine */}
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-[13px] font-bold">ðŸ§ª Reverb Lab : Convolution Space Workbench</span>
        <label className="ml-auto flex items-center gap-2">
          <span className={labelCls}>TARGET TRACK</span>
          <select
            value={target?.id ?? ''}
            onChange={(e) => setTargetId(Number(e.target.value))}
            className="h-7 rounded border border-[var(--border)] bg-[var(--bg-color,#0d0f12)] text-[11px] font-mono px-2 text-[var(--text-main)]"
          >
            {(tracks || []).map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2 min-h-0">
        {/* Zone 2: IR Library & Ingest */}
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
                onClick={() => { setIrId(c.id); setIrName(c.name); }}
                className="flex items-center px-2.5 h-8 rounded border text-[11px] font-mono cursor-pointer hover:bg-white/10 truncate"
                style={{ borderColor: irId === c.id ? color : 'var(--border)', color: irId === c.id ? color : 'var(--text-main)' }}
              >
                ðŸ“ {c.name}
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


        <div className="flex flex-col gap-2 min-w-0">
          {/* Zone 3: Impulse Inspector */}
          <div className={sectionCls}>
            <span className={labelCls}>IMPULSE INSPECTOR</span>
            <canvas
              ref={canvasRef}
              width={PEAK_COLS}
              height={150}
              className="w-full h-[150px] rounded border border-[var(--border)] bg-[var(--bg-color,#0d0f12)]"
            />
            <div className="grid grid-cols-4 gap-1.5">
              {readouts.map(([k, v]) => (
                <div key={k} className="flex flex-col items-center rounded border border-[var(--border)] px-1 py-1.5">
                  <span className="text-[8px] font-mono tracking-wider text-[var(--text-muted,#94a3b8)]">{k}</span>
                  <span className="text-[11px] font-mono font-bold">{v}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Zone 4: Acoustic Shaping & Audition */}
          <div className={sectionCls}>
            <span className={labelCls}>ACOUSTIC SHAPING &amp; AUDITION</span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono w-24">PREDELAY</span>
              <input type="range" min="0" max="250" step="1" value={preDelay} style={{ accentColor: color }}
                onChange={(e) => setPreDelay(Number(e.target.value))} className="flex-1 h-1.5 cursor-pointer" />
              <span className="text-[10px] font-mono w-14 text-right">{preDelay} ms</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono w-24">DECAY DAMPING</span>
              <input type="range" min="1000" max={DAMP_OPEN} step="250" value={damp} style={{ accentColor: color }}
                onChange={(e) => setDamp(Number(e.target.value))} className="flex-1 h-1.5 cursor-pointer" />
              <span className="text-[10px] font-mono w-14 text-right">{damp >= DAMP_OPEN ? 'OPEN' : `${(damp / 1000).toFixed(1)}k`}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono w-24">MIX</span>
              <input type="range" min="0" max="100" step="1" value={mix} style={{ accentColor: color }}
                onChange={(e) => setMix(Number(e.target.value))} className="flex-1 h-1.5 cursor-pointer" />
              <span className="text-[10px] font-mono w-14 text-right">{mix}%</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" role="switch" aria-checked={reverse} onClick={() => setReverse((v) => !v)} className={btnCls}
                style={reverse ? { borderColor: color, color } : undefined}>
                [ REVERSE IR: {reverse ? 'ON' : 'OFF'} ]
              </button>
              <button type="button" onClick={auditioning ? stopAudition : startAudition} className={`${btnCls} ml-auto`}
                style={auditioning ? { borderColor: color, color } : undefined}>
                {auditioning ? '[ â–  STOP ]' : '[ â–¶ AUDITION PING ]'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Zone 5: Commit Bar */}
      <div className="shrink-0 mt-auto flex items-center gap-3 pt-1 border-t border-[var(--border)]">
        <span className="text-[10px] font-mono text-[var(--text-muted,#94a3b8)] truncate">
          Draft: {irName || irId} Â· {preDelay}ms Â· {mix}%
        </span>
        <button type="button" onClick={commit} disabled={!target} className={`${btnCls} ml-auto`}
          style={{ borderColor: color, color }}>
          [ COMMIT SPACE TO ACTIVE TRACK ]
        </button>
      </div>
    </div>
  );
}

export default ReverbLabView;

