import React, { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { nerdBlurbs } from '../../dsp/data-generators.js';
import { DATASET_GROUPS } from '../Library/DatasetLibrary.jsx';
import { SpectralVisualizer } from '../../ui/spectral-visualizer.js';

const SUB_AUDIBLE_DATASETS = {
  'smbh-perseus': 'Infrasonic Signal: Enable Pitch mapping for audibility (57 Octaves Below Middle C)',
  'ligo-chirp': 'Frequency Chirp: Enable Pitch mapping for binary merger sweep tracking',
  'ligo-neutron': 'High-Frequency Riser: Enable Pitch mapping for scale quantization'
};

export function VisualizerDeck({ synth }) {
  const canvasRef = useRef(null);
  const visualizerRef = useRef(null);

  const currentDataType = useAppStore((s) => s.currentDataType);
  const pitchEnabled = useAppStore((s) => s.pitch.enabled);
  const infoBlurbOpen = useAppStore((s) => s.infoBlurbOpen);
  const toggleInfoBlurb = useAppStore((s) => s.toggleInfoBlurb);
  const visMode = useAppStore((s) => s.visMode);
  const setVisMode = useAppStore((s) => s.setVisMode);

  const isPlaying = useAppStore((s) => s.isPlaying);
  const togglePlay = useAppStore((s) => s.togglePlay);
  const bpm = useAppStore((s) => s.bpm);
  const totalBars = useAppStore((s) => s.totalBars);
  const masterVolume = useAppStore((s) => s.masterVolume);
  const setMasterVolume = useAppStore((s) => s.setMasterVolume);

  // Find dataset title
  let currentTitle = 'Quiet Sun Convection';
  for (const group of DATASET_GROUPS) {
    const found = group.items.find((i) => i.id === currentDataType);
    if (found) {
      currentTitle = found.title;
      break;
    }
  }

  const warningReason = SUB_AUDIBLE_DATASETS[currentDataType];
  const showWarning = Boolean(warningReason && !pitchEnabled);

  // Initialize and bind SpectralVisualizer to canvas
  useEffect(() => {
    if (canvasRef.current && synth) {
      visualizerRef.current = new SpectralVisualizer(canvasRef.current, synth);
      visualizerRef.current.setMode(visMode);
      visualizerRef.current.start();
    }
    return () => {
      if (visualizerRef.current) {
        visualizerRef.current.stop();
      }
    };
  }, [synth]);

  // Update visualizer mode
  useEffect(() => {
    if (visualizerRef.current) {
      visualizerRef.current.setMode(visMode);
    }
  }, [visMode]);

  return (
    <div className="visualizer-deck flex-shrink-0">
      <div className="deck-top-row">
        <div className="deck-title-group">
          <div className="visualizer-label">
            Visualizing: <span>{currentTitle}</span>
          </div>
          {showWarning && (
            <span
              style={{
                fontSize: '0.72rem',
                background: 'rgba(255, 165, 0, 0.18)',
                color: '#ffb020',
                border: '1px solid #ffb020',
                padding: '2px 8px',
                borderRadius: '12px',
                fontWeight: 600,
                whiteSpace: 'nowrap'
              }}
              title={warningReason}
            >
              ⚠️ Pitch Mapping Required
            </span>
          )}
          <button className="blurb-toggle-btn" onClick={toggleInfoBlurb}>
            {infoBlurbOpen ? '✕ Close' : 'ℹ️ Info'}
          </button>
        </div>

        <div className="deck-controls">
          <span
            className="audio-status-badge"
            id="transportStateBadge"
            style={{
              fontWeight: 700,
              color: isPlaying ? 'var(--accent)' : 'var(--text-muted)'
            }}
          >
            {isPlaying ? '▶ RUNNING' : '⏸ STOPPED'}
          </span>
          <span
            className="audio-status-badge"
            id="loopSyncBadge"
            style={{ borderLeft: '1px solid var(--border)', paddingLeft: '10px' }}
          >
            ⏱ Loop: {totalBars} Bar{totalBars !== 1 ? 's' : ''} @ {bpm} BPM
          </span>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(128,128,128,0.12)',
              padding: '4px 10px',
              borderRadius: '20px',
              border: '1px solid var(--border)'
            }}
          >
            <span style={{ fontSize: '0.8rem', cursor: 'default' }} title="Master Volume">
              🔊
            </span>
            <input
              type="range"
              id="masterVolSlider"
              min="0"
              max="100"
              value={masterVolume}
              onChange={(e) => setMasterVolume(e.target.value)}
              style={{ width: '65px', margin: 0, cursor: 'pointer' }}
              title="Master Volume"
            />
            <span
              id="masterVolBadge"
              style={{
                fontSize: '0.75rem',
                color: 'var(--accent)',
                fontWeight: 700,
                minWidth: '32px',
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              {masterVolume}%
            </span>
          </div>
          <button
            className={`play-btn ${isPlaying ? 'is-playing' : ''}`}
            id="playBtn"
            onClick={togglePlay}
            aria-label="Toggle Transport"
          >
            <svg className="transport-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              {isPlaying ? (
                <path d="M6 6h12v12H6z" />
              ) : (
                <path d="M8 5v14l11-7z" />
              )}
            </svg>
            <span id="playBtnText">{isPlaying ? 'Stop' : 'Play'}</span>
          </button>
        </div>
      </div>

      {infoBlurbOpen && (
        <div className="nerd-blurb show">
          {nerdBlurbs[currentDataType] || 'Astrophysical observation stream.'}
        </div>
      )}

      {/* Mode Selector Bar */}
      <div
        className="visualizer-mode-bar"
        style={{
          display: 'flex',
          gap: '6px',
          padding: '6px 12px',
          background: 'rgba(0, 0, 0, 0.35)',
          borderBottom: '1px solid var(--border)',
          alignItems: 'center'
        }}
      >
        <span
          style={{
            fontSize: '0.68rem',
            color: 'var(--text-muted)',
            fontWeight: 700,
            letterSpacing: '0.08em',
            fontFamily: 'monospace'
          }}
        >
          MODE:
        </span>
        {[
          { id: 'timeline', label: 'Phrase Waveform' },
          { id: 'spectrum', label: 'FFT Spectrum' },
          { id: 'spectrogram', label: 'Spectrogram' }
        ].map((m) => (
          <button
            key={m.id}
            className={`vis-mode-btn ${visMode === m.id ? 'active' : ''}`}
            onClick={() => setVisMode(m.id)}
            style={{
              background: visMode === m.id ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
              color: visMode === m.id ? '#ffffff' : 'var(--text-muted)',
              border: 'none',
              padding: '3px 10px',
              borderRadius: '4px',
              fontSize: '0.72rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      <canvas
        ref={canvasRef}
        id="astroVisualizer"
        title="Real-time spectral monitor"
        style={{ width: '100%', height: '180px', display: 'block', background: '#0f172a' }}
      />
    </div>
  );
}
