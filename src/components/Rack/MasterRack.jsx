import React, { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { SectionHeader, SECTION_HEADER_SANS } from '../Primitives/SectionHeader.jsx';
import { LAB_PLATE_CLASS } from '../Primitives/LabLauncher.jsx';
import { MasterBusConsole } from '../archetypes/MasterBusConsole/MasterBusConsole.jsx';
import { downloadManifest } from '../../export/manifest-export.js';

// Live [ GR | OUT ] meter feed (MasterBusEngine via synth.getMasterMeters). Idle floor when stopped.
const IDLE_METERS = Object.freeze({ grDb: 0, outPeakDb: -60, outRmsDb: -60 });
// Identical to the C1 OBSERVATORY LabLauncher styling (see Primitives/LabLauncher.jsx).
const EXPORT_BTN_CLASS = `w-full flex items-center justify-center gap-2 ${LAB_PLATE_CLASS}`;

export function MasterRack({ onExportMidi, onExportWav, synth }) {
  const masterBus = useAppStore((s) => s.masterBus);
  const updateMasterBus = useAppStore((s) => s.updateMasterBus);
  const isPlaying = useAppStore((s) => s.isPlaying);
  const bundleManifest = useAppStore((s) => s.bundleManifest);
  const setBundleManifest = useAppStore((s) => s.setBundleManifest);

  const [liveMeters, setLiveMeters] = useState(IDLE_METERS);
  const rafRef = useRef(null);

  // Animate the meter with requestAnimationFrame only while the transport is running.
  // Meter frames only update this component's meter state; EqCurve is memoized so it never re-renders from them.
  useEffect(() => {
    if (!isPlaying || !synth || typeof synth.getMasterMeters !== 'function') {
      setLiveMeters(IDLE_METERS);
      return undefined;
    }
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const m = synth.getMasterMeters();
      if (m) setLiveMeters(m);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, synth]);

  // Auto-Bundle: export the audio/MIDI file, then stagger the provenance manifest (and a MIDI
  // sibling for WAV) by 150 ms so the browser never blocks multi-downloads.
  // Auto-Bundle ON: WAV => audio + MIDI + manifest; MIDI => MIDI + manifest. 150 ms stagger between files.
  const exportWithBundle = (kind) => {
    const bundle = useAppStore.getState().bundleManifest;
    const steps = kind === 'wav'
      ? (bundle ? [onExportWav, onExportMidi, () => downloadManifest(useAppStore.getState())] : [onExportWav])
      : (bundle ? [onExportMidi, () => downloadManifest(useAppStore.getState())] : [onExportMidi]);
    steps.forEach((fn, i) => {
      if (typeof fn !== 'function') return;
      if (i === 0) fn();
      else setTimeout(fn, i * 150);
    });
  };

  const exportDock = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', height: '100%', padding: '4px', boxSizing: 'border-box', overflow: 'hidden' }}>
      <SectionHeader style={{ fontFamily: SECTION_HEADER_SANS }}>Export & Render</SectionHeader>
      <button
        type="button"
        data-slot="c3-export-wav"
        className={EXPORT_BTN_CLASS}
        onClick={() => exportWithBundle('wav')}
      >
        Export Audio [.wav]
      </button>
      <button
        type="button"
        data-slot="c3-export-midi"
        className={EXPORT_BTN_CLASS}
        onClick={() => exportWithBundle('midi')}
      >
        Export MIDI [.mid]
      </button>
      <div className="flex items-center gap-2">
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
  );

  return (
    <div className="col-right flex-shrink-0 flex flex-col h-full min-h-0 overflow-hidden">
      <MasterBusConsole
        value={masterBus}
        onChange={updateMasterBus}
        meters={liveMeters}
        bottomSlot={exportDock}
      />
    </div>
  );
}
