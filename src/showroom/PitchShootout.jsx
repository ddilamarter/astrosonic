import React, { useState, useRef, useEffect } from 'react';
import { OctaveSegment, OctaveRotary, OctaveFader, PitchBand } from '../components/Primitives/index.js';
import { formatHz } from '../components/Primitives/PitchBand.jsx';

const OCTAVE_BOUNDS = {
  SUB: { min: 20, max: 80 },
  BAS: { min: 80, max: 320 },
  MID: { min: 320, max: 1200 },
  HI: { min: 1200, max: 5000 },
};
const OCTAVE_KEYS = ['SUB', 'BAS', 'MID', 'HI'];
const SWEEP_SECONDS = 2;
const MAX_GAIN = 0.5;

const centerOf = (lo, hi) => Math.sqrt(lo * hi);

const closestOctave = (lo, hi) => {
  const c = Math.log(centerOf(lo, hi));
  const dist = (k) => Math.abs(Math.log(centerOf(OCTAVE_BOUNDS[k].min, OCTAVE_BOUNDS[k].max)) - c);
  return OCTAVE_KEYS.reduce((best, k) => (dist(k) < dist(best) ? k : best), 'SUB');
};

const btnStyle = (active, color = '#00e5ff') => ({
  padding: '8px 12px',
  cursor: 'pointer',
  fontFamily: 'monospace',
  fontWeight: 700,
  fontSize: 12,
  borderRadius: 4,
  border: `1px solid ${active ? color : '#2c3a57'}`,
  background: active ? '#06222b' : '#161d2a',
  color: active ? color : '#5b6b8c',
  boxShadow: active ? `0 0 10px ${color}` : 'inset 0 2px 3px rgba(0,0,0,0.6)',
});

export function PitchShootout() {
  const [octave, setOctave] = useState('MID');
  const [minHz, setMinHz] = useState(OCTAVE_BOUNDS.MID.min);
  const [maxHz, setMaxHz] = useState(OCTAVE_BOUNDS.MID.max);
  const [mode, setMode] = useState('steady');
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(50);

  const ctxRef = useRef(null);
  const masterRef = useRef(null);
  const voiceRef = useRef(null);
  const timerRef = useRef(null);

  const center = centerOf(minHz, maxHz);
  const highlighted = closestOctave(minHz, maxHz);

  const selectOctave = (key) => {
    setOctave(key);
    setMinHz(OCTAVE_BOUNDS[key].min);
    setMaxHz(OCTAVE_BOUNDS[key].max);
  };

  const onBand = ({ minHz: lo, maxHz: hi }) => {
    setMinHz(lo);
    setMaxHz(hi);
    setOctave(closestOctave(lo, hi));
  };

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const releaseVoice = () => {
    clearTimer();
    const v = voiceRef.current;
    const ctx = ctxRef.current;
    voiceRef.current = null;
    if (!v || !ctx) return;
    const now = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setTargetAtTime(0, now, 0.015);
    try { v.osc.stop(now + 0.15); } catch (e) { /* already stopped */ }
    v.osc.onended = () => { v.osc.disconnect(); v.gain.disconnect(); };
  };

  useEffect(() => {
    if (!playing) {
      releaseVoice();
      return undefined;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return undefined;
    if (!ctxRef.current) {
      ctxRef.current = new AC();
      masterRef.current = ctxRef.current.createGain();
      masterRef.current.gain.value = (volume / 100) * MAX_GAIN;
      masterRef.current.connect(ctxRef.current.destination);
    }
    const ctx = ctxRef.current;
    ctx.resume?.();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = center;
    gain.gain.value = 0;
    osc.connect(gain);
    gain.connect(masterRef.current);
    osc.start();
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.015);
    voiceRef.current = { osc, gain };
    return releaseVoice;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  useEffect(() => {
    const v = voiceRef.current;
    const ctx = ctxRef.current;
    if (!playing || !v || !ctx) return undefined;
    const f = v.osc.frequency;
    const now = ctx.currentTime;
    f.cancelScheduledValues(now);
    clearTimer();
    if (mode === 'steady') {
      f.setTargetAtTime(center, now, 0.02);
      return clearTimer;
    }
    const lo = Math.max(minHz, 1);
    const hi = Math.max(maxHz, lo + 1);
    let next = now + 0.02;
    const schedule = () => {
      while (next < ctx.currentTime + 4) {
        f.setValueAtTime(lo, next);
        f.exponentialRampToValueAtTime(hi, next + SWEEP_SECONDS);
        next += SWEEP_SECONDS;
      }
    };
    schedule();
    timerRef.current = setInterval(schedule, 500);
    return clearTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, mode, minHz, maxHz]);

  useEffect(() => {
    if (masterRef.current && ctxRef.current) {
      masterRef.current.gain.setTargetAtTime((volume / 100) * MAX_GAIN, ctxRef.current.currentTime, 0.02);
    }
  }, [volume]);

  useEffect(() => () => {
    releaseVoice();
    if (ctxRef.current) {
      ctxRef.current.close?.();
      ctxRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const variants = [
    { id: 'A', name: 'L2-OCT-SEG', sub: 'Segmented Push-Bank', node: <OctaveSegment value={octave} onChange={selectOctave} data-slot="pitch-seg" /> },
    { id: 'B', name: 'L2-OCT-ROT', sub: '4-Position Rotary', node: <OctaveRotary value={octave} onChange={selectOctave} data-slot="pitch-rot" /> },
    { id: 'C', name: 'L2-OCT-FDR', sub: 'Detented Throw Fader', node: <OctaveFader value={octave} onChange={selectOctave} data-slot="pitch-fdr" /> },
    { id: 'D', name: 'L2-PITCH-BND', sub: 'Dual-Boundary Gamut Bracket', node: <PitchBand minHz={minHz} maxHz={maxHz} onChange={onBand} data-slot="pitch-bnd" /> },
  ];

  return (
    <div style={{ background: '#06080d' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        {variants.map((v) => (
          <div
            key={v.id}
            data-slot={`pitch-variant-${v.id}`}
            style={{ border: '1px solid #2c3a57', borderRadius: 6, padding: 16, minWidth: 0, display: 'flex', flexDirection: 'column', background: '#161d2a' }}
          >
            <div style={{ textAlign: 'center', marginBottom: 16, fontFamily: 'monospace' }}>
              <div style={{ color: '#00e5ff', fontWeight: 700, fontSize: 13 }}>VARIANT {v.id} • {v.name}</div>
              <div style={{ color: '#5b6b8c', fontSize: 11, marginTop: 2 }}>{v.sub}</div>
            </div>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
              {v.node}
            </div>
          </div>
        ))}
      </div>

      <div
        data-slot="pitch-octave-tags"
        style={{ marginTop: 16, display: 'flex', gap: 8, fontFamily: 'monospace', fontSize: 11, alignItems: 'center' }}
      >
        <span style={{ color: '#5b6b8c' }}>CLOSEST REGISTER:</span>
        {OCTAVE_KEYS.map((k) => (
          <span
            key={k}
            data-slot={`pitch-tag-${k}`}
            data-active={k === highlighted}
            style={{
              padding: '2px 8px', borderRadius: 3,
              border: `1px solid ${k === highlighted ? '#ff9d00' : '#2c3a57'}`,
              color: k === highlighted ? '#ff9d00' : '#5b6b8c',
              boxShadow: k === highlighted ? '0 0 8px rgba(255,157,0,0.5)' : 'none',
            }}
          >
            {k}
          </span>
        ))}
      </div>

      <div
        data-slot="pitch-audition-bar"
        style={{
          marginTop: 12, padding: 12, border: '1px solid #2c3a57', borderRadius: 6, background: '#161d2a',
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, fontFamily: 'monospace', fontSize: 12,
        }}
      >
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" data-slot="pitch-mode-steady" onClick={() => setMode('steady')} style={btnStyle(mode === 'steady')}>
            [ STEADY TONE ]
          </button>
          <button type="button" data-slot="pitch-mode-sweep" onClick={() => setMode('sweep')} style={btnStyle(mode === 'sweep')}>
            [ DATA SWEEP (0.0 → 1.0) ]
          </button>
        </div>
        <button
          type="button"
          data-slot="pitch-audition-btn"
          onClick={() => setPlaying((p) => !p)}
          style={btnStyle(playing, '#ff9d00')}
        >
          {playing ? '[■ STOP]' : '[▶ AUDITION]'}
        </button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#5b6b8c' }}>
          LEVEL
          <input
            type="range"
            min="0"
            max="100"
            value={volume}
            data-slot="pitch-audition-vol"
            onChange={(e) => setVolume(Number(e.target.value))}
            style={{ accentColor: '#00e5ff' }}
          />
          <span style={{ color: '#00e5ff', width: 36 }}>{volume}%</span>
        </label>
        <div data-slot="pitch-readout" style={{ color: '#00e5ff', marginLeft: 'auto' }}>
          ACTIVE BAND: [{formatHz(minHz)} – {formatHz(maxHz)}] | CENTER: [{formatHz(center)}]
        </div>
      </div>
    </div>
  );
}

export default PitchShootout;

