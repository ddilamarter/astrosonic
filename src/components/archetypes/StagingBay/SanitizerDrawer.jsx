import React from 'react';
import { analyzeColumn } from './sanitizerDsp.js';
import { AMBER, RED, Tip } from './benchUi.jsx';
import { SanitizerScope } from './SanitizerScope.jsx';
import { InfoDeck, PitchDeck } from './PrepControls.jsx';
import { KnobStrip, TransportBar } from './KnobStrip.jsx';

const mono = { fontFamily: 'monospace' };

function Header({ asset, onDiscard }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ ...mono, fontSize: 14, fontWeight: 700, color: '#e1ebf7' }}>DATA SET STAGING LAB</span>
        <span
          data-slot="sanitizer-badge"
          style={{ ...mono, fontSize: 9, color: '#00e5ff', border: '1px solid #161e2e', background: '#06080d', borderRadius: 3, padding: '1px 5px', opacity: 0.8 }}
        >
          L4-VLT-SAN
        </span>
        {asset.isDraft && (
          <span data-slot="draft-indicator" style={{ ...mono, color: AMBER, fontSize: 10 }}>
            ● DRAFT
          </span>
        )}
      </div>
      <button
        type="button"
        data-slot="btn-discard-draft"
        onClick={onDiscard}
        style={{ ...mono, fontSize: 11, background: 'transparent', border: '1px solid #2c3a57', color: '#ff9d00', padding: '3px 10px', borderRadius: 3, cursor: 'pointer' }}
      >
        [ ✕ DISCARD DRAFT ]
      </button>
    </div>
  );
}

function ColumnBar({ asset, params, info, onParams }) {
  return (
    <div
      data-slot="sanitizer-column-bar"
      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: '#0b0f17', border: '1px solid #161e2e', borderRadius: 4 }}
    >
      <span style={{ ...mono, fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4 }}>
        CSV Columns
        <Tip slot="column-tip" text="Selects the active sonification channel: the telemetry column that drives the sound." />
      </span>
      <select
        data-slot="sanitizer-column"
        value={params.column || ''}
        onChange={(e) => onParams({ column: e.target.value })}
        style={{ flex: 1, minWidth: 0, background: '#06080d', color: '#e1ebf7', border: '1px solid #2c3a57', borderRadius: 3, ...mono, fontSize: 12, padding: '4px 6px' }}
      >
        {Object.keys(asset.columns).map((c) => (
          <option key={c} value={c}>
            {analyzeColumn(asset.columns[c]).silent ? '✕ ' : '● '}
            {c}
          </option>
        ))}
      </select>
      <span
        data-slot="channel-badge"
        data-state={info.silent ? 'silent' : 'active'}
        style={{ ...mono, fontSize: 11, padding: '2px 6px', borderRadius: 3, color: info.silent ? RED : '#00e5ff', border: `1px solid ${info.silent ? RED : '#00e5ff'}` }}
      >
        {info.silent ? '✕ SILENT / FLATLINE' : '● ACTIVE SOUND'}
      </span>
    </div>
  );
}

export function SanitizerDrawer(props) {
  const { asset, params, info, rawSig, prepSig, onParams, onDiscard, onSave, onLoadFile, assetIdentity, onAssetIdentityChange } = props;

  return (
    <aside
      data-slot="sanitizer-drawer"
      data-open={asset ? 'true' : 'false'}
      aria-hidden={!asset}
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        transform: asset ? 'translateX(0)' : 'translateX(105%)',
        transition: 'transform 220ms ease',
        background: '#06080d',
        borderLeft: '1px solid var(--border, #374151)',
        boxShadow: '-8px 0 24px rgba(0,0,0,0.5)',
        display: asset ? 'flex' : 'none',
        flexDirection: 'column',
        overflow: 'hidden',
        zIndex: 10
      }}
    >
      <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {asset && (
          <>
            <Header asset={asset} onDiscard={onDiscard} />
            <ColumnBar asset={asset} params={params} info={info} onParams={onParams} />
            <SanitizerScope
              raw={rawSig}
              prepared={prepSig}
              floorHz={params.floorHz}
              ceilHz={params.ceilHz}
              onRange={({ floorHz, ceilHz, octave }) => onParams({ floorHz, ceilHz, octave })}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }} data-slot="sanitizer-grid">
              <PitchDeck params={params} onParams={onParams} />
              <InfoDeck
                asset={asset}
                info={info}
                assetIdentity={assetIdentity}
                onAssetIdentityChange={onAssetIdentityChange}
                onLoadFile={onLoadFile}
                onSave={onSave}
              />
            </div>
            <KnobStrip params={params} onParams={onParams} />
            <TransportBar
              playing={props.playing}
              volume={props.volume}
              listen={props.listen}
              onPlay={props.onPlay}
              onStop={props.onStop}
              onVolume={props.onVolume}
              onListen={props.onListen}
            />
          </>
        )}
      </div>
    </aside>
  );
}

export default SanitizerDrawer;
