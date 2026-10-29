import React, { useRef } from 'react';
import { useAppStore } from '../../store/useAppStore.js';

export function GlobalTransportBar() {
  const isPlaying = useAppStore((s) => s.isPlaying);
  const togglePlay = useAppStore((s) => s.togglePlay);
  const bpm = useAppStore((s) => s.bpm);
  const setBpm = useAppStore((s) => s.setBpm);
  const totalBars = useAppStore((s) => s.totalBars);
  const setTotalBars = useAppStore((s) => s.setTotalBars);
  const scale = useAppStore((s) => s.scale);
  const setScale = useAppStore((s) => s.setScale);
  const masterVolume = useAppStore((s) => s.masterVolume);
  const setMasterVolume = useAppStore((s) => s.setMasterVolume);

  // Tap Tempo calculation
  const tapTimesRef = useRef([]);
  const handleTapTempo = () => {
    const now = performance.now();
    const taps = tapTimesRef.current;
    // Reset if last tap was more than 2 seconds ago
    if (taps.length > 0 && now - taps[taps.length - 1] > 2000) {
      tapTimesRef.current = [];
    }
    tapTimesRef.current.push(now);
    if (tapTimesRef.current.length > 4) {
      tapTimesRef.current.shift();
    }
    if (tapTimesRef.current.length >= 2) {
      let intervals = [];
      for (let i = 1; i < tapTimesRef.current.length; i++) {
        intervals.push(tapTimesRef.current[i] - tapTimesRef.current[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const calculatedBpm = Math.round(60000 / avgInterval);
      setBpm(calculatedBpm);
    }
  };

  const phraseDurationSec = ((60 / bpm) * 4 * totalBars).toFixed(2);

  return (
    <div
      className="global-transport-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 18px',
        background: 'var(--panel-bg)',
        borderBottom: '1px solid var(--border)',
        gap: '16px',
        flexWrap: 'wrap'
      }}
    >
      {/* 1. Play / Stop & State Badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          className={`play-btn ${isPlaying ? 'is-playing' : ''}`}
          onClick={togglePlay}
          aria-label="Toggle Transport"
          style={{ padding: '8px 16px', minWidth: '95px' }}
        >
          <svg className="transport-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            {isPlaying ? (
              <path d="M6 6h12v12H6z" />
            ) : (
              <path d="M8 5v14l11-7z" />
            )}
          </svg>
          <span>{isPlaying ? 'Stop' : 'Play'}</span>
        </button>

        <span
          className="audio-status-badge"
          style={{
            fontWeight: 700,
            fontSize: '0.8rem',
            color: isPlaying ? 'var(--accent)' : 'var(--text-muted)'
          }}
        >
          {isPlaying ? '▶ RUNNING' : '⏸ STOPPED'}
        </span>
      </div>

      {/* 2. Tempo & Tap */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>BPM:</span>
        <input
          type="number"
          min="40"
          max="240"
          value={bpm}
          onChange={(e) => setBpm(e.target.value)}
          style={{ width: '60px', textAlign: 'center', padding: '4px' }}
        />
        <input
          type="range"
          min="40"
          max="220"
          value={bpm}
          onChange={(e) => setBpm(e.target.value)}
          style={{ width: '100px' }}
        />
        <button
          onClick={handleTapTempo}
          style={{
            background: 'rgba(128,128,128,0.12)',
            border: '1px solid var(--border)',
            color: 'var(--text-main)',
            fontSize: '0.75rem',
            padding: '4px 10px',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          👆 Tap
        </button>
      </div>

      {/* 3. Musical Key / Scale */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Key/Scale:</span>
        <select
          value={scale}
          onChange={(e) => setScale(e.target.value)}
          style={{ padding: '4px 8px', fontSize: '0.8rem' }}
        >
          <option value="cMinorPent">C Minor Pentatonic</option>
          <option value="gMinorPent">G Minor Pentatonic</option>
          <option value="aMinor">A Natural Minor (Aeolian)</option>
          <option value="dDorian">D Dorian Mode</option>
          <option value="cMajorPent">C Major Pentatonic</option>
          <option value="eMinor">E Natural Minor</option>
          <option value="fLydian">F Lydian Mode</option>
          <option value="cosmicPhrygian">D Phrygian Dominant</option>
          <option value="wholeTone">Whole Tone (Cosmic Drift)</option>
        </select>
      </div>

      {/* 4. Phrase Length & Duration Sync */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Bars:</span>
        <select
          value={totalBars}
          onChange={(e) => setTotalBars(e.target.value)}
          style={{ padding: '4px 8px', fontSize: '0.8rem' }}
        >
          <option value="0.5">1/2 Bar (2 Beats)</option>
          <option value="1">1 Bar (4 Beats)</option>
          <option value="2">2 Bars (8 Beats)</option>
          <option value="4">4 Bars (16 Beats)</option>
          <option value="8">8 Bars (32 Beats)</option>
          <option value="16">16 Bars (64 Beats)</option>
        </select>
        <span
          style={{
            fontSize: '0.75rem',
            color: 'var(--accent)',
            fontFamily: 'monospace',
            padding: '2px 6px',
            background: 'rgba(0, 229, 255, 0.1)',
            borderRadius: '4px'
          }}
        >
          ⏱ {totalBars} Bar = {phraseDurationSec}s
        </span>
      </div>

      {/* 5. Master Output Volume */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          background: 'rgba(128,128,128,0.12)',
          padding: '4px 12px',
          borderRadius: '20px',
          border: '1px solid var(--border)'
        }}
      >
        <span style={{ fontSize: '0.85rem' }} title="Master Volume">🔊</span>
        <input
          type="range"
          min="0"
          max="100"
          value={masterVolume}
          onChange={(e) => setMasterVolume(e.target.value)}
          style={{ width: '70px', cursor: 'pointer' }}
        />
        <span
          style={{
            fontSize: '0.75rem',
            color: 'var(--accent)',
            fontWeight: 700,
            minWidth: '34px',
            fontVariantNumeric: 'tabular-nums'
          }}
        >
          {masterVolume}%
        </span>
      </div>
    </div>
  );
}

