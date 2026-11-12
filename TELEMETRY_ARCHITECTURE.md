# Telemetry Architecture Audit

**Status:** HERMETIC - All runtime dependencies severed from data-generators.js

## Summary

All runtime components now load telemetry exclusively from telemetryRegistry.json.
Zero procedural generation at runtime. All 287 tests pass.

## New Files Created

1. **src/data/telemetryLoader.js** (203 lines)
   - Pure registry accessor, zero procedural logic
   - Exports: loadStockDataset, getStockSamples, getStockTrackFields
   - All 24 stock targets sourced from JSON

2. **src/constants/scaleConstants.js** (43 lines)
   - Musical scale pitch classes and MIDI root notes
   - Extracted from data-generators.js

## Files Updated (14 total)

### Runtime Components:
- src/store/useAppStore.js
- src/dsp/synth-engine.js
- src/components/Deck/VisualizerDeck.jsx
- src/ui/spectral-visualizer.js
- src/main.js
- src/components/Library/DatasetLibrary.jsx
- src/constants/datasetProvenance.js
- src/constants/datasetVectors.js
- src/components/Modal/IngestLabView.jsx
- src/components/Modal/ObservatoryModal.jsx

### Scale Utilities:
- src/dsp/conditioning.js
- src/export/midi-export.js

### Test Files:
- src/test/telemetryRegistryContract.test.jsx
- src/test/pulsarTiling.test.js
- src/test/ingestLab.test.jsx

## Data Flow (Initial Track Boot)

1. Factory preset "01-interstellar-engine" defines 4 tracks with legacy IDs
2. createTrack() resolves legacy IDs to canonical registry IDs
3. stockTrackFields() loads datapoints from telemetryRegistry.json
4. synth-engine renders audio from registry Float32Array
5. VisualizerDeck paints waveforms from track.datapoints

## Initial Track Mapping

TRK 1: pulsar-vela -> psr-vela -> telemetryRegistry[0].points
TRK 2: ligo-chirp -> gw-150914 -> telemetryRegistry[4].points
TRK 3: exo-kepler -> exo-kepler186f -> telemetryRegistry[9].points
TRK 4: pulsar-crab -> psr-crab -> telemetryRegistry[1].points

## data-generators.js Status

DEPRECATED - Zero runtime imports
Retained for offline harvest scripts only
Deprecation notice added (lines 1-3)

## Test Results

Test Files: 11 passed (11)
Tests: 287 passed (287)
Duration: 5.35s

