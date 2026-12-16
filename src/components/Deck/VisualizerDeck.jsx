import React, { useEffect, useRef } from 'react';
import { useAppStore, computeScrubSnap } from '../../store/useAppStore.js';
import { nerdBlurbs } from '../../data/telemetryLoader.js';
import { DATASET_GROUPS } from '../Library/DatasetLibrary.jsx';
import { SHAPER_PLATE_BASE, SHAPER_PLATE_ON, SHAPER_PLATE_OFF, SHAPER_PLATE_RECESSED, SHAPER_SIZE_LG, SHAPER_SIZE_SM } from '../Common/shaperPlate.js';
import { SpectralVisualizer } from '../../ui/spectral-visualizer.js';
import { SectionHeader } from '../Primitives/SectionHeader.jsx';

const SUB_AUDIBLE_DATASETS = {
  'smbh-perseus': 'Infrasonic Signal: Enable Pitch mapping for audibility (57 Octaves Below Middle C)',
  'ligo-chirp': 'Frequency Chirp: Enable Pitch mapping for binary merger sweep tracking',
  'ligo-neutron': 'High-Frequency Riser: Enable Pitch mapping for scale quantization'
};

export function VisualizerDeck({ synth }) {
  const canvasRef = useRef(null);
  const visualizerRef = useRef(null);
  const accentColorRef = useRef('#00e5ff');

  const currentDataType = useAppStore((s) => s.currentDataType);
  const pitchEnabled = useAppStore((s) => {
    const t = (s.tracks || []).find((tr) => tr.id === s.selectedTrackId) || (s.tracks || [])[0];
    return t?.mappingModules?.pitch?.enabled ?? true;
  });
  const infoBlurbOpen = useAppStore((s) => s.infoBlurbOpen);
  const toggleInfoBlurb = useAppStore((s) => s.toggleInfoBlurb);
  const visMode = useAppStore((s) => s.visMode);
  const visualizerSource = useAppStore((s) => s.visualizerSource);
  const setVisualizerSource = useAppStore((s) => s.setVisualizerSource);
  // Primitive selector: the viewed track id, always one that still exists (falls back to the first track).
  // The phrase waveform paints strictly from that track's own audioBuffer (voice.buffer) with the
  // fixed absolute peak scale in SpectralVisualizer (no cross-track / mix normalisation), so adding,
  // deleting or soloing a sibling track can never change this track's height or shape.
  const selectedTrackId = useAppStore((s) => {
    const list = s.tracks || [];
    return list.some((tr) => tr.id === s.selectedTrackId) ? s.selectedTrackId : (list[0]?.id ?? s.selectedTrackId);
  });
  // Primitive selector: stable string, so track array churn never re-triggers effects
  const accentColor = useAppStore((s) => {
    const t = (s.tracks || []).find((tr) => tr.id === s.selectedTrackId) || (s.tracks || [])[0];
    return t?.color || '#00e5ff';
  });

  const tracks = useAppStore((s) => s.tracks);
  const setSelectedTrackId = useAppStore((s) => s.setSelectedTrackId);
  const updateTrackMixer = useAppStore((s) => s.updateTrackMixer);
  const bpm = useAppStore((s) => s.bpm);
  const totalBars = useAppStore((s) => s.totalBars);
  const rackBypassed = useAppStore((s) => s.rackBypassed);

  // Find dataset title (static catalog, then inducted custom datasets, then legacy default)
  const customDatasets = useAppStore((s) => s.customDatasets);
  let currentTitle = 'Quiet Sun Convection';
  let titleFound = false;
  for (const group of DATASET_GROUPS) {
    const found = group.items.find((i) => i.id === currentDataType);
    if (found) {
      currentTitle = found.title;
      titleFound = true;
      break;
    }
  }
  if (!titleFound) {
    const custom = (customDatasets || []).find((d) => d.id === currentDataType);
    if (custom) currentTitle = custom.title;
  }

  const warningReason = SUB_AUDIBLE_DATASETS[currentDataType];
  const showWarning = Boolean(warningReason && !pitchEnabled);

  // Initialize and bind SpectralVisualizer to canvas
  useEffect(() => {
    if (canvasRef.current && synth) {
      const viz = new SpectralVisualizer(canvasRef.current, synth);
      visualizerRef.current = viz;
      viz.setMode(useAppStore.getState().visMode);
      viz.setSource(useAppStore.getState().selectedTrackId);
      viz.setAccentColor(accentColorRef.current);
      viz.start();
    }
    return () => {
      if (visualizerRef.current) {
        visualizerRef.current.stop(); // also removes the window resize listener
        visualizerRef.current = null;
      }
    };
  }, [synth]);

  // Update visualizer mode
  useEffect(() => {
    if (visualizerRef.current) {
      visualizerRef.current.setMode(visMode);
    }
  }, [visMode]);

  // Analyser source: isolated track tap or master bus (FFT / Spectrogram)
  useEffect(() => {
    if (visualizerRef.current) {
      visualizerRef.current.setAnalyserSource(visualizerSource);
    }
  }, [visualizerSource, synth]);

  // Lock visualizer to the selected track; keyed strictly to mode + track (not the unstable tracks array)
  useEffect(() => {
    if (visualizerRef.current) {
      visualizerRef.current.setSource(selectedTrackId);
    }
  }, [visMode, selectedTrackId]);

  // Inherit the selected track's pastel accent color
  useEffect(() => {
    accentColorRef.current = accentColor;
    if (visualizerRef.current) {
      visualizerRef.current.setAccentColor(accentColor);
    }
  }, [accentColor]);

  // Immediate visualizer refresh when rackBypassed toggles (RAW strips CV overlays, invalidates peak cache)
  useEffect(() => {
    if (visualizerRef.current) {
      visualizerRef.current._peakBuffer = null; // Force peak rebuild
    }
  }, [rackBypassed]);

  // --- Silent transport jog (Phrase Waveform only): drag to scrub, snap to beat grid on release ---
  const scrubRef = useRef({ active: false, snap: null });

  const resolveScrub = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const width = rect && rect.width > 0 ? rect.width : canvas.offsetWidth || 1;
    const ratio = Math.max(0, Math.min(1, ((e.clientX || 0) - (rect?.left || 0)) / width));
    const s = useAppStore.getState();
    return computeScrubSnap(ratio, s.bpm, s.totalBars, Boolean(e.shiftKey));
  };

  const handleScrubDown = (e) => {
    if (visMode !== 'timeline' || visualizerSource === 'master') return;
    const snap = resolveScrub(e);
    if (!snap) return;
    try { e.currentTarget?.setPointerCapture?.(e.pointerId); } catch (err) { /* synthetic pointer */ }
    scrubRef.current = { active: true, snap };
    synth?.beginScrub?.();
    visualizerRef.current?.setScrubRatio?.(snap.snappedRatio);
  };

  const handleScrubMove = (e) => {
    if (!scrubRef.current.active) return;
    const snap = resolveScrub(e);
    if (!snap) return;
    scrubRef.current.snap = snap;
    visualizerRef.current?.setScrubRatio?.(snap.snappedRatio);
  };

  const endScrub = (e, commit) => {
    const st = scrubRef.current;
    if (!st.active) return;
    scrubRef.current = { active: false, snap: null };
    try { e?.currentTarget?.releasePointerCapture?.(e.pointerId); } catch (err) { /* noop */ }
    const snap = commit ? (resolveScrub(e) || st.snap) : null;
    if (snap) synth?.commitSeek?.(snap.snappedSec);
    else synth?.commitSeek?.(synth?.audioCtx ? ((synth.audioCtx.currentTime - synth.playStartTime) % (synth.phraseDurationSec || 1)) : 0);
    visualizerRef.current?.setScrubRatio?.(null);
  };

  return (
    <>
    <div className="mobile-track-pills lg:hidden" data-slot="c2-mobile-track-strip">
      {(tracks || []).map((track, i) => {
        const isSel = track.id === selectedTrackId;
        const isMuted = Boolean(track.mixer?.mute ?? track.mute ?? false);
        return (
          <span key={track.id} className="mobile-track-pill">
            <button
              type="button"
              data-slot="c2-mobile-track-pill"
              data-track-id={track.id}
              aria-pressed={isSel}
              onClick={() => setSelectedTrackId(track.id)}
            >
              TRK {i + 1}
            </button>
            <button
              type="button"
              data-slot="c2-mobile-track-mute"
              aria-pressed={isMuted}
              aria-label={`Mute TRK ${i + 1}`}
              onClick={() => updateTrackMixer(track.id, 'mute', !isMuted)}
            >
              M
            </button>
          </span>
        );
      })}
    </div>
    <div data-slot="c2-visualizer" className="cyber-panel col-inspector visualizer-deck flex-shrink-0 h-[160px] overflow-hidden" style={{ height: '160px', minHeight: '160px', maxHeight: '160px' }}>
      <div className="deck-top-row">
        <div className="deck-title-group min-w-0 flex-1 flex items-center gap-2">
          <div className="visualizer-label min-w-0 max-w-[320px] truncate" title={currentTitle}>
            Visualizing: <span>{currentTitle}</span>
          </div>
          {showWarning && (
            <span
              className="shrink-0"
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
          <button data-slot="c2-vis-info-btn" className="blurb-toggle-btn shrink-0 whitespace-nowrap" onClick={toggleInfoBlurb}>
            {infoBlurbOpen ? '✕ Close' : 'ℹ️ Info'}
          </button>
        </div>

        <div className="deck-controls">
          <span
            id="loopSyncBadge"
            data-slot="c2-vis-loop-badge"
            className="audio-status-badge shrink-0 whitespace-nowrap"
          >
            ⏱ Loop: {totalBars} Bar{totalBars !== 1 ? 's' : ''} @ {bpm} BPM
          </span>
        </div>
      </div>

      {infoBlurbOpen && (
        <div className="nerd-blurb show">
          {(typeof nerdBlurbs[currentDataType] === 'object' ? nerdBlurbs[currentDataType]?.blurb : nerdBlurbs[currentDataType]) || 'Astrophysical observation stream.'}
        </div>
      )}

      {/* Mode Selector Bar */}
      <div
        className="visualizer-mode-bar"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          background: 'var(--panel-bg)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <SectionHeader as="span" data-slot="c2-vis-toggle">PHRASE WAVEFORM</SectionHeader>
        </div>
        <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
          <div
            data-slot="c2-vis-source"
            role="group"
            aria-label="Visualizer Source"
            style={{ display: 'inline-flex', gap: '2px', fontFamily: 'monospace' }}
          >
            {[
              { id: 'track', label: 'TRACK' },
              { id: 'master', label: 'MASTER' }
            ].map((o) => (
              <button
                key={o.id}
                data-vis-source={o.id}
                aria-pressed={visualizerSource === o.id}
                onClick={() => setVisualizerSource(o.id)}
                title={o.id === 'master' ? 'Master bus analyzer (post Event Horizon)' : 'Isolated per-track telemetry'}
                className={`${SHAPER_PLATE_BASE} ${SHAPER_SIZE_SM} ${visualizerSource === o.id ? SHAPER_PLATE_ON : SHAPER_PLATE_RECESSED}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 w-full relative overflow-hidden rounded bg-space-darkest">
        {visMode === 'off' && (
          <div
            data-slot="c2-vis-off"
            className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold tracking-widest"
            style={{ color: 'var(--text-muted)' }}
          >
            VISUALIZER OFF
          </div>
        )}
        <canvas
          ref={canvasRef}
          id="astroVisualizer"
          title="Real-time spectral monitor"
          onPointerDown={handleScrubDown}
          onPointerMove={handleScrubMove}
          onPointerUp={(e) => endScrub(e, true)}
          onPointerCancel={(e) => endScrub(e, false)}
          className="absolute inset-0 w-full h-full block"
          style={{ touchAction: 'none' }}
        />
      </div>
    </div>
    </>
  );
}
