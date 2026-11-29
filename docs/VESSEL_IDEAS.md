# Vessel Ideas

Backlog of concepts for future vessels (standalone instruments and tools). Ideas are not committed work; each needs a design pass before implementation.

## Data Set Based Full Beat Maker

**Status:** Idea (unscheduled)

**Concept:** A standalone sequencer vessel for crafting beat-type sounds and arranging them into full patterns. Drum and percussion voices are built from an array of datasets held in its library, and the resulting patterns can be exported as WAV audio or MIDI.

**Core capabilities:**
- **Dataset library:** Browse and select datasets from an array in the library to act as the raw material for beat sounds (kick, snare, hats, percussion, and similar voices).
- **Sound crafting:** Shape each beat-type voice with per-voice controls. Exact controls are TBD during design.
- **Sequencing:** Step or grid-based pattern sequencing that places crafted voices onto a timeline and builds full beats.
- **Export:** Render the sequenced beat to WAV (audio) or MIDI (note data).

**Architecture options (to decide):**
1. **Astrosonic chassis:** Build as a new vessel on the existing console chassis. Reuses the `.cyber-panel` cards, column hooks, and shared mixer faders from `docs/CONSOLE_BLUEPRINT.md`. Shares the telemetry loader, DSP pipeline, and export path. Tradeoff: inherits the console's constraints and C0 Conductor timing.
2. **Dedicated sequencer:** A separate standalone app focused only on sequencing and export. Simpler scope and UI, and no coupling to the console. Tradeoff: duplicates the dataset and export plumbing, and does not share the existing DSP chain.

**Open questions:**
- Which option (chassis or dedicated) fits the long-term plan?
- Should the dataset library reuse `src/data/telemetryLoader.js` as its data source?
- Does WAV export reuse the existing WYSIWYG render path, and does MIDI export reuse the current MIDI export?
