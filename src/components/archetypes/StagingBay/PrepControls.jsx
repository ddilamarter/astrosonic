import React, { useEffect, useRef } from 'react';
import { OCTAVES, PLAY_LENGTHS } from './sanitizerDsp.js';
import { Tip, btn, btnActive } from './benchUi.jsx';
import { LatchingButton } from '../../Primitives/LatchingButton.jsx';
import { L2RotaryKnob } from '../../Primitives/L2RotaryKnob.jsx';
import { L2Fader } from '../../Primitives/L2Fader.jsx';
import { PRESETS, fmtHz } from '../../../utils/pitchMath.js';

const mono = { fontFamily: 'monospace' };
const cardStyle = {
  background: '#0b0f17',
  border: '1px solid #161e2e',
  borderRadius: 4,
  padding: 8,
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  minWidth: 0
};
const cardTitle = { ...mono, fontSize: 11, fontWeight: 700, color: '#00e5ff' };
const monoInput = {
  background: '#06080d',
  color: '#e1ebf7',
  border: '1px solid #2c3a57',
  borderRadius: 3,
  fontFamily: 'monospace',
  fontSize: 12,
  padding: '4px 6px',
  width: '100%',
  boxSizing: 'border-box'
};

const LENGTH_STEPS = PLAY_LENGTHS.map((b) => ({ value: b, label: `${b} ${b === 1 ? 'Bar' : 'Bars'}` }));
const POLARITY_STEPS = [
  { value: false, label: 'Normal Polarity' },
  { value: true, label: 'Invert Polarity' }
];
const SPIKE_STEPS = [
  { value: false, label: 'OFF' },
  { value: true, label: '±3σ CLAMP' }
];
const AUTO_HOME = { label: 'AUTO', sublabel: 'NORMALIZED', value: 'AUTO' };

export function PitchDeck({ params, onParams }) {
  return (
    <div style={cardStyle} data-slot="card-pitch">
      <div style={cardTitle}>PITCH RANGE (L2-GAM-SCP DECK)</div>
      <div style={{ display: 'flex', gap: 2 }} role="group" aria-label="Octave">
        {OCTAVES.map((o) => (
          <button
            key={o}
            type="button"
            data-slot="prep-octave"
            data-value={o}
            aria-pressed={params.octave === o}
            style={{ ...(params.octave === o ? btnActive : btn), flex: 1, borderRadius: 10 }}
            onClick={() => onParams({ octave: o, floorHz: PRESETS[o].minHz, ceilHz: PRESETS[o].maxHz })}
          >
            {o}
          </button>
        ))}
      </div>
      <div data-slot="pitch-readout" style={{ ...mono, fontSize: 11, color: '#00e5ff' }}>
        Floor: {fmtHz(params.floorHz)} // Ceiling: {fmtHz(params.ceilHz)}
      </div>
      <label style={{ ...mono, fontSize: 11, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
        <input
          data-slot="prep-gate"
          type="checkbox"
          checked={!!params.gate}
          onChange={(e) => onParams({ gate: e.target.checked })}
        />
        Silence Below Floor (Gate)
      </label>
    </div>
  );
}

function Stat({ label, value, tip, slot }) {
  return (
    <div style={{ ...mono, fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}>
      <span data-slot={slot}>
        {label}: {value}
      </span>
      <Tip text={tip} slot={`${slot}-tip`} />
    </div>
  );
}

export function InfoDeck({ asset, info, assetIdentity, onAssetIdentityChange, onLoadFile, onSave }) {
  const fileRef = useRef(null);
  return (
    <div style={cardStyle} data-slot="card-info">
      <div style={cardTitle}>YOUR UPLOADED INFO</div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Stat slot="info-samples" label="Samples" value={info.count} tip="Dataset resolution / row count." />
        <Stat slot="info-nulls" label="Nulls" value={info.nulls} tip="Missing sensor readings automatically interpolated." />
        <Stat slot="info-columns" label="Columns" value={Object.keys(asset.columns).length} tip="Available numeric telemetry channels." />
      </div>
      <label style={{ ...mono, fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}>
        Display Name
        <input
          data-slot="asset-display-name"
          type="text"
          value={assetIdentity?.displayName ?? ''}
          onChange={(e) => onAssetIdentityChange?.({ displayName: e.target.value })}
          style={monoInput}
          placeholder="Enter display name"
        />
      </label>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" data-slot="btn-replace-csv" style={btn} onClick={() => fileRef.current && fileRef.current.click()}>
          [ REPLACE CSV ]
        </button>
        <button
          type="button"
          data-slot="btn-save-vault"
          onClick={onSave}
          style={{
            ...btn,
            flex: 1,
            fontWeight: 700,
            background: 'rgba(0,229,255,0.16)',
            borderColor: '#00e5ff',
            color: '#e1ebf7',
            boxShadow: '0 0 8px rgba(0,229,255,0.35)'
          }}
        >
          [ SAVE PREPARED SOUND TO VAULT ]
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          style={{ display: 'none' }}
          onChange={(e) => {
            onLoadFile(e.target.files && e.target.files[0]);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
