import { useState, useRef, useEffect } from 'react';
import { centerHz } from '../utils/pitchMath.js';

const SWEEP_SECONDS = 2;
const MAX_GAIN = 0.5;

export function usePitchAudition(minHz, maxHz) {
  const [mode, setMode] = useState('steady');
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(50);

  const ctxRef = useRef(null);
  const masterRef = useRef(null);
  const voiceRef = useRef(null);
  const timerRef = useRef(null);

  const center = centerHz(minHz, maxHz);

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

  return { mode, setMode, playing, setPlaying, volume, setVolume };
}

export default usePitchAudition;
