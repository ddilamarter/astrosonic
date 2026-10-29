import React from 'react';
import { Header } from './components/Header/Header.jsx';
import { DatasetLibrary } from './components/Library/DatasetLibrary.jsx';
import { VisualizerDeck } from './components/Deck/VisualizerDeck.jsx';
import { MappingDeck } from './components/Deck/MappingDeck.jsx';
import { MasterRack } from './components/Rack/MasterRack.jsx';
import { useSynthEngine } from './hooks/useSynthEngine.js';

export function App() {
  const { synth, irEngine, exportMidi, exportWav } = useSynthEngine();

  return (
    <div className="astrosonic-app h-screen flex flex-col overflow-hidden bg-space-darkest text-space-text">
      {/* 1. Header (Logo, Link, Theme, Profile) */}
      <Header />

      {/* 2. Three-Column Workspace */}
      <div className="main-container flex-1 flex overflow-hidden min-h-0">
        {/* Column 1: Celestial Library */}
        <DatasetLibrary />

        {/* Column 2: Workspace with Monitor Deck & Mapping Cards */}
        <div className="col-center flex-1 flex flex-col min-w-0 overflow-hidden">
          <VisualizerDeck synth={synth} />
          <MappingDeck />
        </div>

        {/* Column 3: Master Rack & Exporters */}
        <MasterRack
          onExportMidi={exportMidi}
          onExportWav={exportWav}
          irEngine={irEngine}
        />
      </div>
    </div>
  );
}

export default App;
