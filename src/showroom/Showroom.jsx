import React, { useState, useRef, useEffect } from 'react';
import { MicroTrimmer, StandardRotary, MacroKnob, MiniFader, ToggleSwitch, LatchingButton, VUMeter, OctaveSegment, OctaveRotary, OctaveFader } from '../components/Primitives/index.js';
import StagingBay from '../components/archetypes/StagingBay/StagingBay.jsx';

import { PitchLab } from './PitchLab.jsx';
import { RotaryCatalogCard } from './RotaryCatalogCard.jsx';
import { FaderCatalogCard } from './FaderCatalogCard.jsx';
import { TactileDraftShowcase } from './TactileDraftShowcase.jsx';

// ARCHITECTURAL LOCK: L2-GAM-SCP (In-Situ Scope) is the APPROVED pitch gamut archetype
// for promotion into the Sanitizer drawer.
// Stepped rotaries (L2-OCT-ROT, L2-ROT-BIN) share the Bay 01 skin via SteppedDial.jsx.
export function Showroom() {
  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-8">
      <div className="max-w-6xl mx-auto">
        <header className="mb-12 text-center">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
            Component Showroom
          </h1>
          <p className="text-gray-400">Hardware Control Primitives Showcase</p>
        </header>

        {/* Knobs Section */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-6 pb-2 border-b border-gray-700">Rotary Controls</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
              <div className="text-center mb-4">
                <h3 className="text-lg font-mono font-bold text-cyan-400">MicroTrimmer</h3>
                <p className="text-xs text-gray-500 mt-1">L2-KNB-01 â€¢ 28px</p>
              </div>
              <div className="flex justify-center py-4">
                <MicroTrimmer />
              </div>
              <div className="text-xs text-gray-400 mt-4 text-center">
                <p>Compact precision control for fine adjustments</p>
              </div>
            </div>

            <div className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
              <div className="text-center mb-4">
                <h3 className="text-lg font-mono font-bold text-cyan-400">StandardRotary</h3>
                <p className="text-xs text-gray-500 mt-1">L2-KNB-02 â€¢ 42px</p>
              </div>
              <div className="flex justify-center py-4">
                <StandardRotary />
              </div>
              <div className="text-xs text-gray-400 mt-4 text-center">
                <p>General-purpose rotary with enhanced grip</p>
              </div>
            </div>

            <div className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
              <div className="text-center mb-4">
                <h3 className="text-lg font-mono font-bold text-cyan-400">MacroKnob</h3>
                <p className="text-xs text-gray-500 mt-1">L2-KNB-03 â€¢ 56px</p>
              </div>
              <div className="flex justify-center py-4">
                <MacroKnob />
              </div>
              <div className="text-xs text-gray-400 mt-4 text-center">
                <p>Large-format knob with neon arc feedback</p>
              </div>
            </div>
          </div>
        </section>

        {/* Sliders Section */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-6 pb-2 border-b border-gray-700">Linear Controls</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
              <div className="text-center mb-4">
                <h3 className="text-lg font-mono font-bold text-yellow-400">MiniFader</h3>
                <p className="text-xs text-gray-500 mt-1">L2-FDR-01 â€¢ 60mm</p>
              </div>
              <div className="flex justify-center py-4">
                <MiniFader />
              </div>
              <div className="text-xs text-gray-400 mt-4 text-center">
                <p>Compact vertical slider with tactile grip</p>
              </div>
            </div>

            <div className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
              <div className="text-center mb-4">
                <h3 className="text-lg font-mono font-bold text-green-400">VU Meter</h3>
                <p className="text-xs text-gray-500 mt-1">L2-MTR-01 â€¢ 120Ã—40mm</p>
              </div>
              <div className="flex justify-center py-4">
                <VUMeter />
              </div>
              <div className="text-xs text-gray-400 mt-4 text-center">
                <p>Dual-channel level meter with peak hold</p>
              </div>
            </div>
          </div>
        </section>

        {/* Switches Section */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-6 pb-2 border-b border-gray-700">Switch Controls</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
              <div className="text-center mb-4">
                <h3 className="text-lg font-mono font-bold text-purple-400">ToggleSwitch</h3>
                <p className="text-xs text-gray-500 mt-1">L2-SW-01</p>
              </div>
              <div className="flex justify-center py-8">
                <ToggleSwitch />
              </div>
              <div className="text-xs text-gray-400 mt-4 text-center">
                <p>Momentary toggle with bat indicator</p>
              </div>
            </div>

            <div className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
              <div className="text-center mb-4">
                <h3 className="text-lg font-mono font-bold text-red-400">LatchingButton</h3>
                <p className="text-xs text-gray-500 mt-1">L2-SW-02</p>
              </div>
              <div className="flex justify-center py-8">
                <LatchingButton pressedLabel="PLAY" releasedLabel="STOP" />
              </div>
              <div className="text-xs text-gray-400 mt-4 text-center">
                <p>Latching button with press state feedback</p>
              </div>
            </div>
          </div>
        </section>

        {/* Asset Vault & Ingest Sanitizer */}
        <section className="mb-12" data-slot="rack-L4-VLT-SAN">
          <div className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
            <h2 className="text-lg font-mono font-bold text-cyan-400 mb-4 pb-2 border-b border-gray-700">
              L4-VLT-SAN // ASSET VAULT &amp; INGEST SANITIZER
            </h2>
            <StagingBay />
          </div>
        </section>

        {/* Pitch Range Selector Shootout */}
        <section className="mb-12" data-slot="rack-L2-LAB-PITCH">
          <div className="cyber-panel p-6 rounded-lg border bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg" style={{ borderColor: '#2c3a57' }}>
            <h2 className="text-lg font-mono font-bold text-cyan-400 mb-4 pb-2 border-b border-gray-700">
              L2-LAB-PITCH // UNIFIED PITCH SELECTION LAB
            </h2>
            <PitchLab />
          </div>
        </section>

        {/* Canonical Rotary Catalog Card */}
        <section className="mb-12" data-slot="rack-L2-ROT">
          <div className="cyber-panel p-6 rounded-lg border bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg" style={{ borderColor: '#2c3a57' }}>
            <h2 className="text-lg font-mono font-bold text-cyan-400 mb-4 pb-2 border-b border-gray-700">
              L2-ROT // CANONICAL ROTARY DIAL (CHASSIS CORE)
            </h2>
            <RotaryCatalogCard />
          </div>
        </section>

        {/* Canonical Fader Catalog Card */}
        <section className="mb-12" data-slot="rack-L2-FDR">
          <div className="cyber-panel p-6 rounded-lg border bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg" style={{ borderColor: '#2c3a57' }}>
            <h2 className="text-lg font-mono font-bold text-cyan-400 mb-4 pb-2 border-b border-gray-700">
              L2-FDR // CANONICAL CONSOLE FADER (CHASSIS CORE)
            </h2>
            <FaderCatalogCard />
          </div>
        </section>

        {/* Experimental Tactile Draft Primitives */}
        <section className="mb-12" data-slot="rack-L2-DRAFT-TACTILE">
          <div className="cyber-panel p-6 rounded-lg border bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg" style={{ borderColor: '#2c3a57' }}>
            <h2 className="text-lg font-mono font-bold text-cyan-400 mb-4 pb-2 border-b border-gray-700">
              L2-DRAFT-TACTILE // BUTTONS, CHECKBOXES &amp; LABELS
            </h2>
            <TactileDraftShowcase />
          </div>
        </section>

        {/* L3 Signal Flow Architectural Blueprint */}
        <section className="mb-12" data-slot="showroom-l3-signal-blueprint">
          <div className="cyber-panel p-6 rounded-lg border bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg" style={{ borderColor: '#ff6b35' }}>
            <h2 className="text-lg font-mono font-bold text-orange-400 mb-4 pb-2 border-b border-orange-700">
              [ L3 ARCHITECTURAL BLUEPRINT — READ-ONLY SIGNAL TOPOLOGY ]
            </h2>
            <div className="text-sm text-gray-300 space-y-4">
              <p className="text-orange-300 font-semibold">
                CANONICAL REF: <code className="text-cyan-300">docs/SIGNAL_FLOW.md</code> | CONTRACT: <code className="text-cyan-300">src/test/signalFlowContract.test.js</code>
              </p>
              
              <div className="bg-gray-950 p-4 rounded border border-gray-700 font-mono text-xs overflow-x-auto">
                <pre className="text-green-400">{`L1 TELEMETRY → C0 CONDUCTOR → C1 TRACK VOICE → C2 BYPASS RELAY → C3 MIX → 🔊`}</pre>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="font-mono text-cyan-400 mb-2">L3 States</h3>
                  <table className="w-full text-xs border-collapse">
                    <tbody className="font-mono">
                      <tr><td className="text-orange-300">RAW</td><td>C0✅ C2❌</td></tr>
                      <tr><td className="text-orange-300">BYPASS</td><td>C0✅ C2❌</td></tr>
                      <tr><td className="text-orange-300">MUTE</td><td>C0✅ C2⚙️</td></tr>
                      <tr><td className="text-orange-300">MASTERED</td><td>C0✅ C2✅</td></tr>
                    </tbody>
                  </table>
                </div>
                <div>
                  <h3 className="font-mono text-cyan-400 mb-2">Gain Budget</h3>
                  <div className="bg-gray-950 p-2 rounded border border-gray-700 font-mono text-xs">
                    <div>Buffer: <span className="text-green-400">0.25</span></div>
                    <div>Track: <span className="text-green-400">×0.8</span></div>
                    <div>Master: <span className="text-green-400">×0.8</span></div>
                    <div>Pad: <span className="text-green-400">×0.2</span></div>
                    <div className="border-t border-gray-700 mt-1 pt-1">Unity: <span className="text-orange-400">0.032</span></div>
                  </div>
                </div>
              </div>

              <div className="bg-orange-950 border border-orange-700 p-3 rounded">
                <h3 className="font-mono text-orange-300 mb-2 font-bold">🔒 PM Prompt Directive</h3>
                <ol className="list-decimal list-inside text-gray-400 text-xs space-y-1">
                  <li>Reference <code>docs/SIGNAL_FLOW.md</code> before editing <code>synth-engine.js</code></li>
                  <li>Preserve RAW (dryGain=1, wetGain=0) | MASTERED (dryGain=0, wetGain=1)</li>
                  <li>Run <code>npx vitest run src/test/signalFlowContract.test.js</code></li>
                  <li>C0 (bpm/bars/scale) immutable when toggling bypass</li>
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* Technical Specifications */}
        <section className="cyber-panel p-6 rounded-lg border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg">
          <h2 className="text-2xl font-semibold mb-4 pb-2 border-b border-gray-700">Technical Specifications</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-mono text-cyan-400 mb-2">Input Methods</h3>
              <ul className="text-gray-300 space-y-1">
                <li>â€¢ Unified PointerEvents API</li>
                <li>â€¢ Mouse drag support</li>
                <li>â€¢ Touch screen compatibility</li>
                <li>â€¢ Pointer capture for smooth interaction</li>
              </ul>
            </div>
            <div>
              <h3 className="font-mono text-cyan-400 mb-2">Testing Integration</h3>
              <ul className="text-gray-300 space-y-1">
                <li>â€¢ Immutable CDV data-slot attributes</li>
                <li>â€¢ Contract test verification ready</li>
                <li>â€¢ Real-time value monitoring</li>
                <li>â€¢ Visual feedback indicators</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Showroom;
