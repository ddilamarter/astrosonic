import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { SliderRow } from '../Common/SliderRow.jsx';

export function MasterRack({ onExportMidi, onExportWav, irEngine }) {
  const spatial = useAppStore((s) => s.spatial);
  const updateSpatial = useAppStore((s) => s.updateSpatial);

  return (
    <div className="col-right w-[385px] flex-shrink-0 flex flex-col overflow-y-auto overflow-x-hidden">
      {/* 2. MASTER SPATIAL FIELD */}
      <div className="cyber-panel col-master section-box">
        <h2>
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

      {/* 4. EXPORT & RENDER */}
      <div className="cyber-panel col-master section-box">
        <h2>Export & Render</h2>
        <button
          className="w-full text-left p-3 mb-3 rounded-md border font-semibold cursor-pointer transition-colors hover:brightness-125 active:scale-[0.98]"
          style={{ background: 'var(--panel-bg)', borderColor: 'var(--panel-border)', color: 'var(--text-main)' }}
          onClick={onExportWav}
        >
          [ ⤓ Export Audio (.wav) ]
          <br />
          <span style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--text-dim)' }}>
            Master PCM WAV
          </span>
        </button>
        <button
          className="w-full text-left p-3 rounded-md border font-semibold cursor-pointer transition-colors hover:brightness-125 active:scale-[0.98]"
          style={{ background: 'var(--panel-bg)', borderColor: 'var(--border)', color: 'var(--text-main)' }}
          onClick={onExportMidi}
        >
          [ ⤓ Export MIDI (.mid) ]
          <br />
          <span style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--text-dim)' }}>
            Metric Phrase Grid
          </span>
        </button>
      </div>
    </div>
  );
}
