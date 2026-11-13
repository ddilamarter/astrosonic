import React from 'react';
import { EQ_TOPOLOGY_LABELS } from '../../../constants/moduleRegistry.js';
import { useModuleDrawerState } from '../ModuleDrawerViews';

const EQ_BANDS = [['60', 'low'], ['250', 'lowMid'], ['1K', 'mid'], ['4K', 'highMid'], ['12K', 'high']];

export function EqDrawerView() {
  const { mm, set } = useModuleDrawerState();
  const eqState = { enabled: false, low: 0, lowMid: 0, mid: 0, highMid: 0, high: 0, topology: 'api', ...(mm.eq || {}) };
  return (
    <>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Mode</span>
        <select value={eqState.topology} onChange={(e) => set('eq', 'topology', e.target.value)}>
          <option value="api">{EQ_TOPOLOGY_LABELS.api.name}</option>
          <option value="baxandall">{EQ_TOPOLOGY_LABELS.baxandall.name}</option>
          <option value="pultec">{EQ_TOPOLOGY_LABELS.pultec.name}</option>
        </select>
      </div>
      <div
        className="eq-container"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '6px',
          marginTop: '12px',
          padding: '10px',
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '6px',
          opacity: eqState.enabled ? 1 : 0.5
        }}
      >
        {EQ_BANDS.map(([freq, bandKey]) => (
          <div
            key={freq}
            className="eq-band"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, minWidth: 0 }}
          >
            <div className="recessed-fader-track" style={{ height: '100px', padding: '0 4px' }}>
              <div className="fader-zero-detent" />
              <input
                type="range"
                data-slot="c2-drawer-fader"
                data-param-key={bandKey}
                className="eq-fader"
                min="-12"
                max="12"
                step="0.1"
                value={eqState[bandKey]}
                onChange={(e) => set('eq', bandKey, Number(e.target.value))}
                onDoubleClick={() => set('eq', bandKey, 0)}
                style={{ writingMode: 'vertical-lr', direction: 'rtl', height: '100px', margin: 0, cursor: 'pointer' }}
              />
            </div>
            <span className="font-mono text-[0.625rem] text-[var(--text-dim)]" style={{ fontSize: '0.625rem', color: 'var(--text-dim, var(--text-muted))', marginTop: '8px' }}>
              {freq}
            </span>
            <span className="cyber-badge font-mono text-[0.625rem] font-semibold" style={{ fontSize: '0.625rem', color: 'var(--accent)', fontWeight: 600, textAlign: 'center', maxWidth: '100%' }}>
              {eqState[bandKey] > 0 ? '+' : ''}{Number(eqState[bandKey]).toFixed(1)} dB
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
