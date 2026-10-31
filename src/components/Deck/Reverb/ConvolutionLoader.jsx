import React, { useRef, useState } from 'react';
import { getSharedIREngine } from '../../../dsp/ir-engine.js';

/**
 * Convolution Impulse Response (IR) loader.
 * Recovered from Baseline v0.51 (drawer-controls.js handleFileSelected + ir-engine.js loadCustomWav):
 * validates a .wav file, decodes it through IREngine, and reports the result upstream.
 *
 * Props:
 *  - activeColor: track accent color
 *  - irFileName: currently displayed IR name
 *  - fileInputRef: optional external ref so a parent dropdown ("Custom WAV Upload...") can open the picker
 *  - onLoaded(cleanName, irEngine): called after a successful decode
 */
export default function ConvolutionLoader({ activeColor, irFileName, fileInputRef, onLoaded }) {
  // Telemetry (length / channels / rate / peak) is read from the decoded IREngine buffer.
  const localRef = useRef(null);
  const inputRef = fileInputRef || localRef;
  const engineRef = useRef(getSharedIREngine()); // shared singleton also consumed by the render pipeline
  const [status, setStatus] = useState('idle'); // idle | decoding | error
  const [dragOver, setDragOver] = useState(false);
  const [telemetry, setTelemetry] = useState(null); // { duration, channels, sampleRate, peak }

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.wav')) {
      alert('Please select a valid .wav Audio Impulse Response file.');
      return;
    }
    setStatus('decoding');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const ok = await engineRef.current.loadCustomWav(arrayBuffer, file.name);
      if (ok) {
        const stats = engineRef.current.getTelemetry();
        if (stats) setTelemetry(stats);
        setStatus('idle');
        onLoaded?.(file.name.replace(/\.[^/.]+$/, ''), engineRef.current);
      } else {
        setStatus('error');
      }
    } catch (err) {
      console.error('[ConvolutionLoader] Failed to load IR:', err);
      setStatus('error');
    }
  };

  const label =
    status === 'decoding' ? `⏳ Decoding...` : status === 'error' ? '❌ Error Decoding File' : irFileName;

  const stats = [
    ['LENGTH', telemetry ? `${telemetry.duration.toFixed(2)} s` : '—'],
    ['CHANNELS', telemetry ? (telemetry.channels === 1 ? 'MONO' : 'STEREO') : '—'],
    ['RATE', telemetry ? `${(telemetry.sampleRate / 1000).toFixed(1)} kHz` : '—'],
    ['PEAK', telemetry ? `${(20 * Math.log10(Math.max(telemetry.peak, 1e-6))).toFixed(1)} dB` : '—'],
  ];

  return (
    <div className="flex flex-col gap-3">
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
      }}
      onClick={() => inputRef.current?.click()}
      style={{
        borderColor: dragOver ? activeColor : `${activeColor}80`,
        backgroundColor: dragOver ? `${activeColor}22` : `${activeColor}0a`,
        minHeight: '84px',
      }}
      className="border-2 border-dashed rounded-md px-5 py-4 text-center cursor-pointer hover:bg-[var(--track-accent)]/15 transition-all flex flex-col items-center justify-center gap-1.5"
    >
      <input
        type="file"
        ref={inputRef}
        accept=".wav,audio/wav"
        className="hidden"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          if (e.target.files?.[0]) handleFile(e.target.files[0]);
          e.target.value = '';
        }}
      />
      <span className="text-[10px] font-mono font-bold tracking-wider text-[var(--text-muted,#94a3b8)]">
        IMPULSE RESPONSE
      </span>
      <span className="text-[13px] font-bold truncate max-w-full" style={{ color: activeColor }}>
        {label}
      </span>
      <span className="text-[10px] font-mono text-[var(--text-main,#e2e8f0)]">
        {dragOver ? 'RELEASE TO LOAD' : 'DROP .WAV HERE OR CLICK TO BROWSE'}
      </span>
    </div>

    <div className="grid grid-cols-4 gap-2">
      {stats.map(([k, v]) => (
        <div
          key={k}
          className="flex flex-col items-center gap-0.5 rounded border border-[var(--border,#2d3748)] bg-[var(--bg-color,#0d0f12)] px-2 py-2"
        >
          <span className="text-[9px] font-mono tracking-wider text-[var(--text-muted,#94a3b8)]">{k}</span>
          <span className="text-[12px] font-mono font-bold text-[var(--text-main,#e2e8f0)]">{v}</span>
        </div>
      ))}
    </div>
    </div>
  );
}
