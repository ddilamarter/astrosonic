import React, { useEffect, useState } from 'react';
import { Header } from './components/Header/Header.jsx';
import { DatasetLibrary } from './components/Library/DatasetLibrary.jsx';
import { VisualizerDeck } from './components/Deck/VisualizerDeck.jsx';
import { MappingDeck } from './components/Deck/MappingDeck.jsx';
import { MasterRack } from './components/Rack/MasterRack.jsx';
import { useSynthEngine } from './hooks/useSynthEngine.js';
import TrackManager from './components/TrackManager.jsx';
import { ModalRoot } from './components/Modal/ModalRoot.jsx';
import { FloatingLabModal } from './components/Modal/FloatingLabModal.jsx';
import { GuidedWalkthrough } from './components/Modal/GuidedWalkthrough.jsx';
import { useAppStore } from './store/useAppStore.js';
import { loadSessionFromFile, SESSION_EXTENSION } from './export/session-file.js';

// Elements where Space has its own native meaning (text entry, activation, selection).
const SPACE_IGNORED_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A']);
const SPACE_IGNORED_ROLES = new Set(['button', 'link', 'textbox', 'combobox', 'listbox', 'slider', 'spinbutton', 'checkbox', 'radio', 'switch', 'menuitem', 'option', 'tab']);

const isSpaceIgnoredTarget = (target) => {
  if (!target || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (SPACE_IGNORED_TAGS.has(target.tagName)) return true;
  const role = target.getAttribute('role');
  return Boolean(role && SPACE_IGNORED_ROLES.has(role));
};

export function App() {
  const { synth, irEngine, exportMidi, exportWav, triggerBufferUpdate } = useSynthEngine();
  const walkthroughActive = useAppStore((s) => s.walkthroughStep > 0);
  // Mobile landscape (<1024px) active zone. CSS hides the inactive columns; all columns stay mounted.
  const [mobileZone, setMobileZone] = useState('c2');
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const MOBILE_ZONES = [
    { id: 'c1', label: 'C1: TRACKS' },
    { id: 'c2', label: 'C2: DECK & FX' },
    { id: 'c3', label: 'C3: MASTER' },
  ];

  // Global Spacebar transport toggle (Play/Stop)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat) return;                                   // ignore key-repeat chatter
      if (e.ctrlKey || e.metaKey || e.altKey) return;         // leave browser/OS shortcuts alone
      if (isSpaceIgnoredTarget(e.target)) return;            // text inputs & native controls keep Space
      if (useAppStore.getState().activeModal) return;        // no transport toggle behind an open modal
      if (e.target instanceof HTMLElement && e.target.closest('[role="dialog"]')) return; // keys inside a floating lab stay local

      e.preventDefault();                                    // prevent page scroll
      useAppStore.getState().togglePlay();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Drag-and-drop airlock: only .astrosonic files are intercepted; other drops (datasets, IR wavs) pass through.
  useEffect(() => {
    const hasSession = (e) => {
      const items = e.dataTransfer?.items;
      if (items && items.length) return [...items].some((i) => i.kind === 'file');
      return false;
    };
    const onDragOver = (e) => {
      if (hasSession(e)) e.preventDefault();
    };
    const onDrop = (e) => {
      const files = [...(e.dataTransfer?.files || [])];
      const file = files.find((f) => f.name.toLowerCase().endsWith(SESSION_EXTENSION));
      if (!file) return;
      e.preventDefault();
      e.stopPropagation();
      loadSessionFromFile(file, useAppStore, triggerBufferUpdate).catch((err) => alert(`Session load failed: ${err.message}`));
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop, true);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop, true);
    };
  }, [triggerBufferUpdate]);

  return (
    <div className="astrosonic-app h-screen max-lg:h-auto max-lg:min-h-dvh flex flex-col overflow-hidden max-lg:overflow-y-visible bg-space-darkest text-space-text">
      {/* 1. Header (Logo, Link, Theme, Profile) */}
      <Header triggerBufferUpdate={triggerBufferUpdate} />

      {/* 1b. Mobile zone switcher (<1024px only) */}
      <div className="mobile-zone-switch lg:hidden" data-slot="mobile-zone-switch" role="tablist" aria-label="Workspace zone">
        {MOBILE_ZONES.map((z) => (
          <button
            key={z.id}
            type="button"
            role="tab"
            data-slot="mobile-zone-tab"
            data-zone={z.id}
            aria-selected={mobileZone === z.id}
            className={`mobile-zone-tab${mobileZone === z.id ? ' is-active' : ''}`}
            onClick={() => setMobileZone(z.id)}
          >
            [ {z.label} ]
          </button>
        ))}
      </div>

      {/* Portrait nudge (<768px portrait only; CSS-gated, dismissible) */}
      {!nudgeDismissed && (
        <div className="portrait-nudge" data-slot="mobile-portrait-nudge" role="status">
          <span>Rotate to landscape for the full pocket-synth layout.</span>
          <button type="button" data-slot="mobile-portrait-nudge-dismiss" aria-label="Dismiss orientation hint" onClick={() => setNudgeDismissed(true)}>✕</button>
        </div>
      )}

      {/* 2. Three-Column Workspace */}
      <div className="main-container w-full flex-1 flex overflow-hidden max-lg:overflow-y-visible max-lg:h-auto min-h-0" data-mobile-zone={mobileZone}>
        {/* Column 1: Celestial Library + Track Manager */}
        <div className="col-left flex flex-col h-full min-h-0 bg-space-dark border-r border-space-border overflow-hidden">
          <DatasetLibrary />
          <TrackManager />
        </div>

        {/* Column 2: Workspace with Monitor Deck & Mapping Cards */}
        <div className="col-center flex-1 flex flex-col min-w-0 overflow-hidden">
          <VisualizerDeck synth={synth} />
          <MappingDeck />
        </div>

        {/* Column 3: Master Rack & Exporters */}
        <MasterRack
          onExportMidi={exportMidi}
          onExportWav={exportWav}
          synth={synth}
        />
      </div>

      {/* 3. Global Modal Host */}
      <ModalRoot />

      {/* 4. Non-blocking floating lab window (sibling of ModalRoot; independent of activeModal) */}
      <FloatingLabModal />

      {/* 5. Non-blocking spotlight walkthrough (mounted only while active) */}
      {walkthroughActive && <GuidedWalkthrough />}
    </div>
  );
}

export default App;
