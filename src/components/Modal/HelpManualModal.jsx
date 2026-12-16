import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';

const SECTION_TITLE = { fontSize: 13, fontWeight: 700, color: 'var(--text-main)', margin: '12px 0 4px' };
const BODY = { fontSize: 12, lineHeight: 1.55, color: 'var(--text-muted)', margin: '0 0 8px' };
const LIST = { fontSize: 12, lineHeight: 1.55, color: 'var(--text-muted)', paddingLeft: 18, margin: '0 0 8px' };

function CockpitMap() {
  return (
    <div data-slot="help-cockpit-map">
      <p style={SECTION_TITLE}>Cockpit Map (C0–C3)</p>
      <p style={SECTION_TITLE}>Zone C0: Conductor Bar</p>
      <ul style={LIST}>
        <li><strong>Beats (BPM &amp; TAP):</strong> Sets the global master tempo driving <code>RHYTHM</code> subdivisions (<code>1/2</code>–<code>1/32</code>), <code>DELAY</code> sync, <code>Sound Shaper</code> phrase clocks, and <code>LFO</code> rates across all tracks. <code>TAP</code> taps the tempo in.</li>
        <li><strong>Bars (1/2–16 Bars):</strong> Sets the global loop length (<code>loopLengthBars</code>), stretching or compressing how each dataset's time series unfolds over the loop.</li>
        <li>
          <strong>Key:</strong> Sets the global root note and scale, quantizing pitch across all tracks when <code>Tune to Scale</code> is enabled.
          <br />
          <em>Beginner tip:</em> start with <code>Minor Pentatonic</code> (foolproof: almost nothing clashes), use <code>Natural Minor</code> for dark or cinematic tones, and <code>Major</code> for bright or uplifting ones. <code>Modes &amp; Exotic</code> (Dorian, Lydian, Phrygian Dominant, Whole Tone) are colorful but more likely to sound unusual.
        </li>
        <li><strong>Global Scope:</strong> C0 governs global timing and harmonic framing across all tracks. It stays active in both <code>[ RAW ]</code> and <code>[ FX ACTIVE ]</code> rack modes. Presets and Session Save also live here.</li>
      </ul>
      <p style={SECTION_TITLE}>Zone C1: Observatory &amp; Track Manager</p>
      <ul style={LIST}>
        <li><strong>Observatory (24 Sets):</strong> Browse the curated astronomical datasets and load one into the active track.</li>
        <li><strong>User Vault &amp; Data Set Conditioning:</strong> Bring in your own CSV/FITS data and condition it into a playable series.</li>
        <li><strong>Track Manager (Up to 4 Tracks):</strong> Add, select, and layer up to four independent tracks.</li>
        <li><strong>Track Strips (VOL, PAN, TILT &amp; M/S):</strong> Per-track level, pan, square-handle Tilt EQ, and Mid/Side routing.</li>
      </ul>
      <p style={SECTION_TITLE}>Zone C2: Channel Inspector &amp; Rule The Cosmos</p>
      <ul style={LIST}>
        <li><strong>Phrase Visualizer (TRACK | MASTER):</strong> Shows the waveform of the selected track or the summed master bus.</li>
        <li><strong>Rack Mode ([ FX ACTIVE ] / [ RAW ]):</strong> <code>[ FX ACTIVE ]</code> runs the insert modules; <code>[ RAW ]</code> bypasses them for an instant A/B against the source.</li>
        <li><strong>Amalgamation Lab (CV Matrix):</strong> Route modulation sources to module parameters.</li>
        <li><strong>7 Modular Processors (Pitch, Filter, Overdrive, Rhythm, Delay, Reverb, Stereo Field + Sound Shapers):</strong> Each module is individually on or off.</li>
      </ul>
      <p style={SECTION_TITLE}>Zone C3: Master Bus &amp; Export</p>
      <ul style={LIST}>
        <li><strong>Bus Meter (OUT L/R + GR):</strong> Live output levels and gain reduction.</li>
        <li><strong>Master COMP &amp; 4-Band EQ:</strong> Glue and tone-shape the final mix.</li>
        <li><strong>Spatial (Width &amp; Mono-Maker) &amp; Limiter:</strong> Stereo width, bass mono-maker, and the output limiter.</li>
        <li><strong>Export &amp; Render (.wav, .mid, Auto-bundle Manifest):</strong> Render audio, export MIDI, and bundle a manifest with the export.</li>
      </ul>
    </div>
  );
}

export function HelpManualModal({ onClose }) {
  // Closes Help and starts the non-blocking spotlight tour (mounted by App as an overlay).
  const launchWalkthrough = () => {
    useAppStore.getState().startWalkthrough();
    useAppStore.getState().closeModal();
  };

  return (
    <div className="flex flex-col h-full min-h-0" data-slot="help-manual-modal">
      <div
        className="flex items-center justify-between px-4 py-3 flex-shrink-0 gap-3"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <h2 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
          Help &amp; Field Manual
        </h2>
        <button
          type="button"
          className="btn-hw btn-hw-icon"
          aria-label="Close help manual"
          data-slot="help-close-btn"
          onClick={onClose}
        >
          ✕
        </button>
      </div>

      <div className="px-4 pt-3 flex-shrink-0 flex flex-col gap-3">
        <button
          type="button"
          className="btn-hw btn-hw-lg"
          data-slot="help-walkthrough-cta"
          onClick={launchWalkthrough}
        >
          Launch Interactive Walkthrough
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        <CockpitMap />
      </div>
    </div>
  );
}

export default HelpManualModal;
