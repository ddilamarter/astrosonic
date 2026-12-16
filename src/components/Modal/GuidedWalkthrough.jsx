import React, { useEffect, useLayoutEffect, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';

// Mounted by App.jsx only while walkthroughStep > 0 (non-blocking; no full-screen backdrop).

// Nine-step spotlight tour. Each step targets an existing data-slot; the spotlight is purely visual
// (pointer-events: none) so the app stays fully interactive underneath.
export const WALKTHROUGH_STEPS = Object.freeze([
  { slot: 'tempoInput', title: 'C0 · Tempo (BPM & TAP)', tip: 'Set the master tempo in BPM, or press TAP to tap it in. Tempo drives RHYTHM subdivisions, DELAY sync, Sound Shaper clocks and LFO rates across all tracks.' },
  { slot: 'scaleSelect', title: 'C0 · Key (Scale & Modes)', tip: 'Pick the root and scale. Pentatonic, Minor and Major are beginner-safe; Modes & Exotic (Dorian, Lydian, Phrygian Dominant, Hirajoshi) are colorful and more likely to sound unusual.' },
  { slot: 'loopLengthSelect', title: 'C0 · Bars (Loop Length)', tip: 'Set the global loop length from 1/2 bar up to 16 bars. Bars never change tempo or scale.' },
  { slot: 'c0-preset-select', title: 'C0 · Presets (Load & Save)', tip: 'Load a curated session from the PRESET menu. Save Preset stores your current setup under a new name.' },
  { slot: 'saveSessionBtn', title: 'C0 · Session Save (Open & Save)', tip: 'Open an .astrosonic session file to restore a whole setup, or Save to store your current setup as one.' },
  { slot: 'launcher-observatory', title: 'Observatory', tip: 'Open the Observatory to pick a real astronomical dataset for the active track.' },
  { slot: 'c2-module-strip', module: 'pitch', title: 'Pitch Module', tip: 'Open PITCH, then engage [ SHAPER ON ] and try FREE WAVE versus 1/4.' },
  { slot: 'c2-master-bypass', title: 'Master FX Bypass', tip: 'RAW bypasses every Rule The Cosmos insert module for an instant A/B against the source.' },
  { slot: 'c3-master-rack', title: 'Master Rack & Export', tip: 'Shape the final mix with COMP / EQ / Limiter, then export via the c3 export dock.' },
]);

const findTarget = ({ slot, module }) => {
  if (typeof document === 'undefined') return null;
  const moduleSel = module ? `[data-module-id="${module}"]` : '';
  return document.querySelector(`[data-slot="${slot}"]${moduleSel}`)
    || document.getElementById(slot);
};

export function GuidedWalkthrough() {
  const walkthroughStep = useAppStore((s) => s.walkthroughStep);
  const stopWalkthrough = useAppStore((s) => s.stopWalkthrough);
  const closeAllFloatingLabs = useAppStore((s) => s.closeAllFloatingLabs);
  // Any open floating lab (e.g. 02 PITCH during Step 3) owns the screen: the C2 spotlight ring is hidden while it is open.
  const hasOpenFloatingLab = useAppStore((s) => Object.values(s.floatingLabs).some((l) => l.open));
  const [rect, setRect] = useState(null);
  const total = WALKTHROUGH_STEPS.length;
  const step = Math.max(0, Math.min(total - 1, walkthroughStep - 1));
  const current = WALKTHROUGH_STEPS[step];
  const onClose = () => { closeAllFloatingLabs(); stopWalkthrough(); };

  useLayoutEffect(() => {
    const el = findTarget(current);
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step, current]);

  useEffect(() => {
    const onResize = () => {
      const el = findTarget(current);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [current]);

  // Store setWalkthroughStep clamps to 0..5 (legacy 5-step cap), so step navigation writes the 1..total range directly.
  const goToStep = (n) => {
    closeAllFloatingLabs();
    useAppStore.setState({ walkthroughStep: Math.max(1, Math.min(total, n)) });
  };
  const back = () => goToStep(walkthroughStep - 1);
  const next = () => goToStep(walkthroughStep + 1);

  return (
    <div data-slot="walkthrough-overlay" className="fixed inset-0 z-[60] pointer-events-none">
      {rect && !hasOpenFloatingLab && (
        <div
          data-slot="walkthrough-spotlight"
          style={{
            position: 'fixed',
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
            borderRadius: 6,
            border: '2px solid #22d3ee',
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.45), 0 0 14px rgba(34,211,238,0.55)',
            pointerEvents: 'none',
          }}
        />
      )}
      <div
        data-slot="walkthrough-card"
        className="pointer-events-auto fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-md rounded-lg p-4"
        style={{ background: 'var(--panel-bg)', border: '1px solid var(--border)', color: 'var(--text-main)' }}
      >
        <div className="flex items-center justify-between mb-2">
          <span data-slot="walkthrough-step-counter" className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
            {step + 1} / {total}
          </span>
          <button
            type="button"
            className="btn-hw btn-hw-sm"
            data-slot="walkthrough-close"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <h3 className="text-sm font-semibold mb-1">{current.title}</h3>
        <p className="text-xs mb-3" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>{current.tip}</p>
        <div className="flex justify-between gap-2">
          <button
            type="button"
            className="btn-hw btn-hw-sm"
            data-slot="walkthrough-back"
            onClick={back}
            disabled={step === 0}
          >
            Back
          </button>
          <button
            type="button"
            className="btn-hw btn-hw-sm"
            data-slot="walkthrough-next"
            onClick={next}
            disabled={step === total - 1}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

export default GuidedWalkthrough;
