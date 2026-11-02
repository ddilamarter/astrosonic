import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { SliderRow } from '../Common/SliderRow.jsx';
import { LIMITER_MODES } from '../../dsp/master-limiter.js';
import { downloadManifest } from '../../export/manifest-export.js';

export function MasterRack({ onExportMidi, onExportWav, irEngine }) {
  const spatial = useAppStore((s) => s.spatial);
  const updateSpatial = useAppStore((s) => s.updateSpatial);
  const masterLimiterMode = useAppStore((s) => s.masterLimiterMode);
  const setMasterLimiterMode = useAppStore((s) => s.setMasterLimiterMode);
  const toggleFloatingLab = useAppStore((s) => s.toggleFloatingLab);
  const bundleManifest = useAppStore((s) => s.bundleManifest);
  const setBundleManifest = useAppStore((s) => s.setBundleManifest);

  // Auto-export bundle: also download the provenance manifest after a WAV / MIDI export
  const bundleIfEnabled = () => {
    if (useAppStore.getState().bundleManifest) downloadManifest(useAppStore.getState());
  };

  return (
    <div className="col-right w-[390px] flex-shrink-0 flex flex-col overflow-y-auto overflow-x-hidden">
      {/* 2. MASTER SPATIAL FIELD */}
      <div data-slot="c3-master-rack" className="cyber-panel col-master section-box">
        <h2 className="text-[0.95rem] font-bold uppercase tracking-wider text-white">
          Master Spatial Field
          <Tooltip
            physics="Mid/Side matrix expanding high-frequency side phase while centering low frequencies."
            utility="Creates wide ambient soundstages with mono club sub stability."
          />
        </h2>
        <p className="section-desc">
          Sculpt the stereo image. Expand high frequencies past the speakers while anchoring low-end sub frequencies dead center.
        </p>

        <div className="mixer-fader-group" style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '10px', '--fader-accent': 'var(--text-muted)' }}>
          <SliderRow
            dataSlot="c3-stereo-width"
            label="Stereo Width (M/S)"
            value={spatial.stereoWidth}
            displayValue={`${spatial.stereoWidth}% (${spatial.stereoWidth === 100 ? 'Natural' : spatial.stereoWidth > 100 ? 'Wide' : 'Narrow'})`}
            min={0}
            max={200}
            step={5}
            defaultValue={100}
            onChange={(stereoWidth) => updateSpatial({ stereoWidth })}
          />
          <SliderRow
            dataSlot="c3-mono-maker"
            label="Mono Maker (Bass Crossover)"
            value={spatial.monoBass}
            min={0}
            max={300}
            step={10}
            defaultValue={140}
            unit=" Hz"
            onChange={(monoBass) => updateSpatial({ monoBass })}
          />
        </div>
      </div>

      {/* 3. EVENT HORIZON CEILING */}
      <div data-slot="c3-limiter-mode" className="cyber-panel col-master section-box">
        <h2 className="text-[0.95rem] font-bold uppercase tracking-wider text-white">
          Event Horizon Ceiling
          <Tooltip
            physics="Master-bus ceiling: clean -3 dBFS clamp, warm tanh saturation, or brickwall hard clamp."
            utility="Protects playback and the exported WAV from overs; warm adds gentle harmonic glue."
          />
        </h2>
        <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
          {LIMITER_MODES.map((m) => (
            <button
              key={m}
              data-limiter-mode={m}
              className="export-trigger text-xs font-mono font-semibold"
              aria-pressed={masterLimiterMode === m}
              style={masterLimiterMode === m ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
              onClick={() => setMasterLimiterMode(m)}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* 4. EXPORT & RENDER */}
      <div className="cyber-panel col-master section-box">
        <h2 className="text-[0.95rem] font-bold uppercase tracking-wider text-white">Export & Render</h2>
        <button
          data-slot="c3-export-wav"
          className="export-trigger mb-3 text-sm font-bold tracking-wider py-2.5"
          onClick={() => { onExportWav?.(); bundleIfEnabled(); }}
        >
          [ ⤓ Export Audio (.wav) ]
          <br />
          <span style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--text-dim)' }}>
            Master PCM WAV
          </span>
        </button>
        <button
          data-slot="c3-export-midi"
          className="export-trigger text-sm font-bold tracking-wider py-2.5"
          onClick={() => { onExportMidi?.(); bundleIfEnabled(); }}
        >
          [ ⤓ Export MIDI (.mid) ]
          <br />
          <span style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--text-dim)' }}>
            Metric Phrase Grid
          </span>
        </button>
        <div data-slot="c3-provenance-lab-btn" style={{ display: 'contents' }}>
          <button
            data-slot="c3-provenance-lab"
            className="export-trigger mt-3 text-sm font-bold tracking-wider py-2.5"
            onClick={toggleFloatingLab ? () => toggleFloatingLab('PROVENANCE') : undefined}
          >
            [ 🔭 Provenance Lab ]
            <br />
            <span style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--text-dim)' }}>
              Dataset Sources &amp; Manifest
            </span>
          </button>
        </div>
        <div className="flex items-center gap-2 mt-3">
          <label
            data-slot="c3-bundle-manifest"
            className="flex items-center gap-2 text-xs font-mono cursor-pointer text-[var(--text-dim)]"
          >
            <input
              type="checkbox"
              data-slot="c3-auto-manifest-toggle"
              checked={bundleManifest}
              onChange={(e) => setBundleManifest(e.target.checked)}
            />
            Auto-bundle with WAV
          </label>
          <Tooltip
            tip={
              <>
                <strong>Auto-Bundle Provenance with Master WAV</strong>
                <br />
                Simultaneously downloads a matching _Manifest.md sidecar file with every WAV export. Provides ready-to-paste astrophysical liner notes, track origins, and patch recall for your YouTube video descriptions, Spotify release credits, SoundCloud notes, and sample pack documentation.
              </>
            }
          />
        </div>
      </div>
    </div>
  );
}
