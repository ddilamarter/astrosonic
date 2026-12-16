import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { MODULE_BOM } from '../../constants/blueprintManifest.js';

// EOSS Control Manifest: read-only matrix over MODULE_BOM for 05 FILTER, 06 OVERDRIVE and 08 PAN.
const MANIFEST_MODULES = Object.freeze([
  { id: 'filter', name: 'FILTER' },
  { id: 'overdrive', name: 'OVERDRIVE' },
  { id: 'pan', name: 'Stereo Field' },
]);
const MANIFEST_HEAD = ['Module', 'Control (UI Label)', 'data-slot', 'Bay', 'Default', 'Min', 'Max'];
const MANIFEST_CELL = { padding: '4px 8px', borderBottom: '1px solid var(--border)', fontSize: 11, color: 'var(--text-main)', textAlign: 'left', verticalAlign: 'top' };
const MANIFEST_HEADCELL = { ...MANIFEST_CELL, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' };
const fmtBound = (v, unit) => (v === undefined || v === null ? '—' : `${v}${unit === '%' || unit === 'Hz' || unit === 's' ? unit : ''}`);

const TABS = [
  { id: 'quickstart', label: 'Quickstart & Recipes' },
  { id: 'cockpit', label: 'Cockpit Map (C0–C3)' },
  { id: 'controls', label: 'Controls & Backups' },
];

const SECTION_TITLE = { fontSize: 13, fontWeight: 700, color: 'var(--text-main)', margin: '12px 0 4px' };
const BODY = { fontSize: 12, lineHeight: 1.55, color: 'var(--text-muted)', margin: '0 0 8px' };
const LIST = { fontSize: 12, lineHeight: 1.55, color: 'var(--text-muted)', paddingLeft: 18, margin: '0 0 8px' };

function QuickstartTab() {
  return (
    <div data-slot="help-tab-quickstart">
      <p style={BODY}>
        AstroSonic sonifies <strong>real astronomical observations</strong> (pulsars, exoplanet transits,
        solar flares, and gravitational waves) and runs them through studio-grade DSP. It is built for
        classrooms at every age level, curious sound explorers, DAW beatmakers, and cinematic Foley designers.
      </p>
      <p style={SECTION_TITLE}>Percussive ↔ Melodic Continuum</p>
      <p style={BODY}>
        Any dataset can become a drum beat or a melodic pad. Shape the same telemetry with the modules
        to move it along the continuum.
      </p>
      <ul style={LIST}>
        <li>
          <strong>Turn a Percussive Loop into a Floating Pad:</strong> load <code>02 Beat Juice</code>,
          raise Octave in <code>PITCH</code>, then raise Mix in <code>REVERB</code>.
        </li>
        <li>
          <strong>Turn a Melodic Pad into a Snappy Drum Beat:</strong> load <code>05 Celestial Bluebird</code>
          (or <code>16 Moondance</code>), engage{' '}
          <code>RHYTHM</code> (<code>RATCHET PULSE</code> at <code>1/8</code>), and add{' '}
          <code>OVERDRIVE</code> grit.
        </li>
      </ul>
      <p style={SECTION_TITLE}>2-Minute Quickstart</p>
      <ol style={LIST}>
        <li>Start with <code>01 Battlefield Crackle</code> (or click <code>S</code> to solo one track on a multi-track preset).</li>
        <li>Open <code>PITCH</code>.</li>
        <li>Engage <code>[ SHAPER ON ]</code> on the right.</li>
        <li>Toggle <code>FREE WAVE</code> versus <code>1/2</code> / <code>1/4</code> / <code>1/8</code>.</li>
        <li>Repeat on <code>FILTER</code> and <code>RHYTHM</code>.</li>
      </ol>
    </div>
  );
}

function CockpitTab() {
  return (
    <div data-slot="help-tab-cockpit">
      <p style={SECTION_TITLE}>Zone C0: Conductor Bar</p>
      <ul style={LIST}>
        <li><strong>Beats (BPM &amp; TAP):</strong> Sets the global master tempo driving <code>RHYTHM</code> subdivisions (<code>1/2</code>–<code>1/32</code>), <code>DELAY</code> sync, <code>Sound Shaper</code> phrase clocks, and <code>LFO</code> rates across all tracks. <code>TAP</code> taps the tempo in.</li>
        <li><strong>Bars (1/2–16 Bars):</strong> Sets the global loop length (<code>loopLengthBars</code>), stretching or compressing how each dataset's time series unfolds over the loop.</li>
        <li><strong>Key:</strong> Sets the global root note and musical scale (<code>C Minor Pentatonic</code>, <code>A Natural Minor (Aeolian)</code>, etc.), quantizing pitch across all tracks when <code>Tune to Scale</code> is enabled.</li>
        <li><strong>Global Scope:</strong> C0 governs global timing and harmonic framing across all tracks. It stays active in both <code>[ RAW ]</code> and <code>[ FX ACTIVE ]</code> rack modes. Presets and Session Save also live here.</li>
      </ul>
      <ul style={LIST}>
        <li><strong>Zone C1 (Observatory):</strong> 30+ datasets, custom CSV/FITS intake, and up to 4 tracks with Vol/Field plus square-handle Tilt EQ.</li>
        <li><strong>Zone C2 (Deck):</strong> Waveform visualizer, Amalgamation Lab CV matrix, <code>[ FX ACTIVE ] / [ RAW ]</code>, and 8 modular processors.</li>
        <li><strong>Zone C3 (Master Rack):</strong> Meter Bridge, Master COMP, 4-Band EQ, Spatial, Limiter, and <code>.wav</code> / <code>.mid</code> / <code>.md</code> export.</li>
      </ul>
    </div>
  );
}

function ControlsTab() {
  return (
    <div data-slot="help-tab-controls">
      <p style={SECTION_TITLE}>EOSS CONTROL MANIFEST</p>
      <div style={{ overflowX: 'auto', marginBottom: 12 }}>
        <table data-slot="eoss-control-manifest" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {MANIFEST_HEAD.map((h) => (
                <th key={h} scope="col" style={MANIFEST_HEADCELL}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MANIFEST_MODULES.flatMap((m) => (MODULE_BOM[m.id] || []).map((c) => (
              <tr key={`${m.id}-${c.key}`} data-slot="eoss-manifest-row" data-param-key={c.key}>
                <td style={MANIFEST_CELL}>{m.name}</td>
                <td style={MANIFEST_CELL}>{c.label}</td>
                <td style={{ ...MANIFEST_CELL, fontFamily: 'monospace' }}>{c.dataSlot || '—'}</td>
                <td style={MANIFEST_CELL}>{c.bay || 'Anchor'}</td>
                <td style={MANIFEST_CELL}>{fmtBound(c.default, c.unit)}</td>
                <td style={MANIFEST_CELL}>{fmtBound(c.min, c.unit)}</td>
                <td style={MANIFEST_CELL}>{fmtBound(c.max, c.unit)}</td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>
      <ul style={LIST}>
        <li><strong>Solid handle</strong> is the static anchor; the <strong>glowing ghost needle</strong> shows live Sound Shaper modulation.</li>
        <li><strong>Mouse Wheel</strong> plus <strong>Shift</strong> performs fine-trim on any fader.</li>
        <li><strong>Double-Click</strong> resets a control to its center or default value.</li>
        <li><code>.astrosonic</code> session files are portable across devices (use <code>SAVE</code> in the top bar).</li>
      </ul>
    </div>
  );
}

const TAB_VIEWS = { quickstart: QuickstartTab, cockpit: CockpitTab, controls: ControlsTab };

export function HelpManualModal({ onClose }) {
  const [tab, setTab] = useState('quickstart');
  const openModal = useAppStore((s) => s.openModal);
  const ActiveTab = TAB_VIEWS[tab];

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
        <div role="tablist" className="flex gap-1.5 flex-wrap">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              data-slot={`help-tab-${t.id}`}
              className={`btn-hw btn-hw-sm${tab === t.id ? ' is-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        <ActiveTab />
      </div>
    </div>
  );
}

export default HelpManualModal;
