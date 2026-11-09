import React, { useState } from 'react';
import { OctaveSegment, OctaveRotary, OctaveFader, PitchBand } from '../components/Primitives/index.js';
import { PitchTower } from '../components/Primitives/PitchTower.jsx';
import { PitchCenterAperture } from '../components/Primitives/PitchCenterAperture.jsx';
import { PitchScope } from '../components/Primitives/PitchScope.jsx';
import { PRESETS, closestPreset, centerHz, spanOctaves } from '../utils/pitchMath.js';
import { usePitchAudition } from './usePitchAudition.js';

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

const cellStyle = {
  background: '#06080d',
  border: '1px solid #2c3a57',
  borderRadius: 6,
  padding: 12,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 8,
};

const gridStyle = (min) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 12 });

function Cell({ id, title, children }) {
  return (
    <div data-slot={`cell-${id}`} style={cellStyle}>
      <div style={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 700, color: '#ff9d00' }}>{id}</div>
      <div style={{ fontFamily: 'monospace', fontSize: 9, color: '#5b6b8c' }}>{title}</div>
      <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>{children}</div>
    </div>
  );
}

function DeckTitle({ text }) {
  return <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#00e5ff', margin: '16px 0 8px', letterSpacing: 1 }}>{text}</div>;
}

export function PitchLab() {
  const [range, setRange] = useState({ minHz: 110, maxHz: 3200 });
  const { minHz, maxHz } = range;
  const { mode, setMode, playing, setPlaying, volume, setVolume } = usePitchAudition(minHz, maxHz);

  const center = centerHz(minHz, maxHz);
  const span = spanOctaves(minHz, maxHz);
  const preset = closestPreset(minHz, maxHz);

  const selectPreset = (key) => setRange({ ...PRESETS[key] });
  const onRange = ({ minHz: lo, maxHz: hi }) => setRange({ minHz: lo, maxHz: hi });

  return (
    <div data-slot="pitch-lab" style={{ background: '#06080d', fontFamily: 'monospace' }}>
      <div
        data-slot="pitch-lab-monitor"
        style={{
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 10,
          background: '#161d2a', border: '1px solid #2c3a57', borderRadius: 6,
        }}
      >
        <button type="button" data-slot="pitch-lab-transport" onClick={() => setPlaying((p) => !p)} style={btnStyle(playing, '#ff9d00')}>
          {playing ? '[■ STOP]' : '[▶ AUDITION]'}
        </button>
        <button type="button" data-slot="pitch-lab-mode-steady" onClick={() => setMode('steady')} style={btnStyle(mode === 'steady')}>
          [ STEADY TONE ]
        </button>
        <button type="button" data-slot="pitch-lab-mode-sweep" onClick={() => setMode('sweep')} style={btnStyle(mode === 'sweep')}>
          [ DATA SWEEP ]
        </button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#5b6b8c' }}>
          VOL
          <input
            data-slot="pitch-lab-volume"
            type="range" min={0} max={100} value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            style={{ accentColor: '#00e5ff' }}
          />
          <span style={{ color: '#00e5ff', minWidth: 36 }}>{volume}%</span>
        </label>
      </div>
      <div data-slot="pitch-lab-telemetry" style={{ margin: '8px 0', fontSize: 12, color: '#00e5ff' }}>
        MIN: [{Math.round(minHz)} Hz] | MAX: [{Math.round(maxHz)} Hz] | CENTER: [{Math.round(center)} Hz] | SPAN: [{span.toFixed(2)} Oct]
      </div>

      <DeckTitle text="DECK A // DISCRETE" />
      <div style={gridStyle(220)}>
        <Cell id="L2-OCT-SEG" title="SEGMENTED STRIP"><OctaveSegment value={preset} onChange={selectPreset} data-slot="lab-seg" /></Cell>
        <Cell id="L2-OCT-ROT" title="STEPPED ROTARY"><OctaveRotary value={preset} onChange={selectPreset} data-slot="lab-rot" /></Cell>
        <Cell id="L2-OCT-FDR" title="NOTCHED FADER"><OctaveFader value={preset} onChange={selectPreset} data-slot="lab-fdr" /></Cell>
      </div>

      <DeckTitle text="DECK B // CONTINUOUS GAMUT" />
      <div style={gridStyle(280)}>
        <Cell id="L2-GAM-TWR" title="PITCH TOWER"><PitchTower minHz={minHz} maxHz={maxHz} onChange={onRange} data-slot="lab-twr" /></Cell>
        <Cell id="L2-GAM-CTR" title="CENTER + APERTURE"><PitchCenterAperture minHz={minHz} maxHz={maxHz} onChange={onRange} data-slot="lab-ctr" /></Cell>
        <Cell id="L2-GAM-SCP" title="IN-SITU SCOPE"><PitchScope minHz={minHz} maxHz={maxHz} onChange={onRange} data-slot="lab-scp" /></Cell>
        <Cell id="L2-PITCH-BND" title="HORIZONTAL CORRIDOR"><PitchBand minHz={minHz} maxHz={maxHz} onChange={onRange} data-slot="lab-bnd" /></Cell>
      </div>
    </div>
  );
}

export default PitchLab;
