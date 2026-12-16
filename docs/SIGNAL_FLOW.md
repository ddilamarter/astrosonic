# AstroSonic EOSS Layer 3 — Signal Flow Architecture

**Version:** 1.0.0  
**Status:** CANONICAL REFERENCE — Immutable Signal Topology  
**Enforcement:** `.clinerules` mandate + automated `signalFlowContract.test.js`

---

## Executive Summary

AstroSonic EOSS Layer 3 (Empirical Observation Signal Stack) defines the **canonical end-to-end audio signal topology** from L1 Telemetry Archive ingestion through C0 Conductor governance, C1 Track Voice rendering, C2 Insert Bypass Relay, C2 Visualizer Tap, C3 Mixer Bus, and Master Bus output. This document is the **single source of truth** for all signal routing, gain staging, and architectural contracts.

Every modification to `src/dsp/synth-engine.js`, channel strip routing, bypass relays, or gain nodes **must** preserve the topology documented here and pass `src/test/signalFlowContract.test.js`.

---

## ASCII Signal Flow Schematic

[See full diagram in repository - depicts L1 Telemetry → C0 Conductor → C1 Track Voice → C2 Wet/Dry Bypass Relay (filterNode → dryGainNode + wetGainNode chains → gainNode) → C2 Visualizer Tap → C3 Mixer Bus → C3 Master Bus → Speakers]

## Sub-C Granular Block Diagram (Stage-Level Topology)

### **C0 — Conductor Bus (Global Governor)**
```
BPM | Bars | Loop Seconds | Root Key/Scale
```
- **Role:** Master tempo, timeline length, and root tonic (governs both RAW and FX paths).
- **Immutability:** NEVER bypassed by C2 `rackBypassed`. Toggling RAW mode never alters C0 state.

### **Stage A — Offline PCM Render Chain**
```
L1 Archive / Sanitizer
  → Archetype Tiling (Pulse / Wavetable / Sweep)
  → [RAW Early Exit: renderRawLoopBuffer]
     ||
  → [FX: C2-02 Pitch/Scale → C2-03 Dynamics → Velocity/Density → Offline Saturation/Makeup → Stereo Pan]
```
- **RAW Path:** Bypasses all C2 modules, renders pure L1 telemetry with C0 conductorScale tonic via `renderRawLoopBuffer`.
- **FX Path:** Applies C2 pitch transposition, velocity dynamics (via `applyDynCompPCM`), density gating, offline saturation, and stereo pan.

### **Sub-C: C2 Module Mapping Table (9 Modules)**

| Module | ID | Title | Key | Offline PCM | Live Strip | Live CV Destination | RAW Bypass |
|--------|----|----|-----|-------------|------------|-----------------|------------|
| C2-02 | 02 | Pitch | `pitch` | Archetype+Scale | - | ✓ (Detune) | ✓ |
| C2-03 | 03 | Dynamics | `velocity` | `applyDynCompPCM` | - | - | ✓ |
| C2-04 | 04 | Filter | `filter` | Bypassed | BiquadFilter | ✓ (Cutoff) | ✓ |
| C2-05 | 05 | Overdrive | `overdrive` | `applyOverdrive` | - | ✓ (Drive) | ✓ |
| C2-06 | 06 | 5-Band EQ | `eq` | `_applyPCMEq` | - | - | ✓ |
| C2-07 | 07 | Stereo Field | `pan` | Pan Trajectory | PannerNode | - | ✓ |
| C2-08 | 08 | Delay | `delay` | Bypassed (LIVE-ONLY; offline export is dry) | DelayNode + feedback (`updateLiveDelay`) | - | ✓ |
| C2-09 | 09 | Rhythm | `density` | Density Gate | - | - | ✓ |
| C2-10 | 10 | Reverb | `reverb` | `applyReverb` | - | - | ✓ (Post-FX) |

**Notes:**
- **Legacy ID Resolution:** `getStockSamples` now calls `resolveDatasetId` internally, so `pulsar-vela` → `psr-vela` automatically.
- **Dynamics Wiring:** `mm.velocity.enabled` maps to `cfg.dynComp`, applied post-EQ via `applyDynCompPCM` (4:1 ratio, -12 dBFS threshold). In the live graph `eqHigh.connect(dynComp)`: the 5-Band EQ high shelf feeds the Dynamics compressor directly.
- **Retired Module (01 Sculpting):** the `sculpt` store slice, `sculptSlew` / `sculptInvert` flags and the Sculpt Bite/VCA stage have been removed from the signal chain. Remaining module IDs are not renumbered.
- **RAW Early Exit:** When `cfg.isBypassed === true` and samples exist, `_renderTrackPCM` calls `renderRawLoopBuffer` and returns immediately, skipping all DSP. The same exit is taken when `cfg.vaultRawRoute` or `cfg.stockRawRoute` is set. `stockRawRoute` is a stock (non-custom) track with all C2 modules idle and a harmonic exciter; it applies C1 Tilt (`applyTiltPCM`) to the raw mono buffer before the L=R write, so 0% Tilt lands at 0.25 peak per channel, matching RAW. `cfg.isBypassed` is the RAW relay: it engages the dry wire and forces tilt to 0 dB only when at least one C2 module is live. **Option 1 (PM-approved):** when every C2 module is idle (`cfg.tiltC2Idle`, `isC2IdleTrack`), C1 Tilt holds across the `[ RAW ]` / `[ FX ACTIVE ]` toggle: the baked buffer (`applyTiltPCM` on the RAW early exit) and the live shelves (`_applyVoiceTilt`, mirrored on a dedicated dry-wire tilt pair) stay identical, so a redundant rack toggle with all C2 muted leaves audio and the waveform unchanged. The Master Bus relay and dry/wet gain invariant are unchanged.

### **Stage B — Live Web Audio Graph**
```
BufferSource
  → Input Split
  → [Dry Bypass Relay (RAW: dryGain=1.0, wetGain=0.0)]
     ||
  → [Wet Chain:
      C2-01 Filter → C2-02 Drive → C2-03 5-Band EQ (eqHigh) → Dynamics Comp (dynComp) →
      C2-06 Delay (LIVE-ONLY DelayNode echo, feedback loop) →
      C2-07 Reverb → C2-08 Gate → C2-09 Panner → wetGain (RAW: 0.0)]
  → C1 Track Fader/Mute
  → C3 Master Sum
  → C3 Master EQ → C3 Master Spatial → C3 Master Limiter
  → [C3 Export Tap / Monitor Pad / Audio Out]
```

### **C2 — Live CV Modulation (Amalgamation Lab retired)**
```
Telemetry Curve → User-Selected C2 AudioParams (Filter Cutoff / Drive / EQ / Gate Threshold)
```
- **Status:** The Amalgamation Lab UI (`c2-mod-lab-launcher`, `MODULATION` floating window, `amalg-lab-power`) and its master A/B toggle (`amalgamationEnabled`, `setAmalgamationMasterBypass`) were removed. Legacy `modulationMatrix` keys in presets/sessions are tolerated and ignored at the UI layer.
- **Bypass Conditions:** Gated off only when C2 is `[ RAW ]` (`rackBypassed === true`).
- **Zero-CV Enforcement:** When RAW is engaged, ALL CV modulation depths (pitch detune, filter CV) are immediately zeroed via the `_isRackBypassed()` gate. `refreshLiveCvDepths()` re-applies this on every RAW toggle.

**Layer Breakdown:**
- **L1**: Telemetry Archive (1024-point datasets, provenance metadata)
- **C0**: Conductor (BPM, bars, scale tonic - NEVER bypassed)
- **C1**: Track Voice (offline PCM rendering, 44.1kHz stereo, peak=0.25)
- **C2**: Wet/Dry Bypass Relay (RAW: dryGain=1/wetGain=0 | MASTERED: dryGain=0/wetGain=1)
  - Dry Wire: dryGainNode → gainNode (bypasses all 10 FX)
  - Wet Chain: filterNode → 10 DSP modules → pannerNode → wetGainNode → gainNode
- **C2**: Visualizer Tap (dead-end analyser)
- **C3**: Mixer Bus (track gainNodes → masterSumNode)
- **C1**: Track TILT EQ (post-dynamics insert: low shelf 350 Hz @ -tiltDb → high shelf 1800 Hz @ +tiltDb; ±11 dB; RAW bypassed). Tilt EQ and C1 Track exciters are the allowed C1 Track-stage DSP.
- **C3**: Master Bus Console (masterSumNode → MasterBusEngine [EQ → VCA COMP → M/S Spatial → Limiter PUSH+CEIL+CLN/WRM/BRK] → masterGainNode → speakers). The C3 bus stays in the path in both [ RAW ] and FX (dry = 0 / wet = 1). [ RAW ] only bypasses the C2 insert rack.

## L3 Semantic State Lexicon

| State | Definition | C0? | C2 FX? | Path |
|-------|------------|-----|--------|------|
| **RAW** | Unadulterated telemetry PCM. C0 ACTIVE, C2 DSP bypassed. | ✅ | ❌ | dryGain→gain |
| **BYPASS** | Synonym for RAW. Transparent dry-wire relay. | ✅ | ❌ | Same as RAW |
| **MUTE** | Fader kill. C0 clock continues. | ✅ | ⚙️ | gain=0 |
| **MASTERED** | Full wet FX chain. C0 still governs. | ✅ | ✅ | wetGain→gain |

**Key:** RAW ≠ "No C0". RAW always respects BPM/bars/scale. C0 never bypasses. C2 FX bypasses.

## Unity Gain Staging

```
Buffer Peak: 0.25 (-12 dBFS/track)|Track Fader: ×0.8|Master Fader: ×0.8|Monitor Pad: ×0.2
Unity: 0.25 × 0.8 × 0.8 × 0.2 = 0.032 (-29.9 dBFS)|6-Track Mix: 0.192 peak (-14 dBFS)
```

## C0 Conductor Contract

| Param | Type | Range | Default | Role |
|-------|------|-------|---------|------|
| bpm | Number | 20-200 | 120 | Master tempo |
| totalBars | Number | 1-64 | 4 | Transport loop length |
| scale | String | C-B | C | Root tonic for quantization |

**Guarantees:** Toggling `rackBypassed` never alters `bpm`, `totalBars`, `scale`. Unified playhead. Offline buffer size = `floor(44100 × totalBars × (60/bpm) × 4)`.

## Acyclic Graph Invariant

Strictly feedforward except the 10 DELAY feedback loop (gain ≤ 0.88), which is a live Web Audio cycle on the channel strip (`delayNode ↔ delayFeedback`). Offline PCM does not process delay. No track-to-track feedback. Analyser taps are dead-ends.

## 10 DELAY Architecture (Option 2: Live-Only)

- **Live-only:** `OFFLINE_DELAY_BYPASS = true`. The per-track PCM never processes delay, so **WAV export is dry**. This intentionally breaks offline WYSIWYG parity in exchange for zero-latency fader drags.
- **Live graph:** `tiltHigh → delayIn → (dry: delayDry → delayOut) | (echo: delayNode → delayWet → delayOut)`, with `delayNode ↔ delayFeedback` as the feedback loop.
- **Parameter routing:** `useSynthEngine` → `updateLiveDelay(trackId, dlm)` → `setTargetAtTime` on `delayNode.delayTime` (beats × 60 / BPM, clamped 0–2 s), `delayFeedback.gain` (clamped 0.88), `delayWet.gain` (perceptual taper) and `delayDry.gain` (1 − wet).
- **Decoupled from regen:** `'delay'` is not in `REGEN_MODULES`. Edits to `enabled`, `time`, `feedback` or `mix` never reach `_renderTrackPCM` or `scheduleMixRegen`.

**Forbidden:** Track output → upstream node, masterSumNode → track input, modulation CV loops.

## Critical Reminders

### Modifying `src/dsp/synth-engine.js`
1. Reference this document first
2. Run `npx vitest run src/test/signalFlowContract.test.js`
3. Preserve dry/wet relay: RAW (dryGain=1, wetGain=0) | MASTERED (dryGain=0, wetGain=1)

### Prompting DSP Changes
- Reference `docs/SIGNAL_FLOW.md`
- Cite specific C-layer (C0/C1/C2/C3)
- Clarify C0 (timeline) vs C2 (FX)

### Acoustic Parity Validation
Render `psr-vela` in RAW (Track 1) and Ingest Lab Raw. Measure RMS (\< 0.05 dB diff), frequency (< 1 ms period diff).

## File Map

| File | Layer | Responsibilities |
|------|-------|------------------|
| `src/dsp/synth-engine.js` | C1+C2+C3 | PRIMARY CONTRACT ENFORCEMENT SITE |
| `src/dsp/scratchpad-synth.js` | L1 | Isolated audition player |
| `src/store/useAppStore.js` | C0 | Session state (bpm/bars/scale/rackBypassed) |
| `src/test/signalFlowContract.test.js` | L3 | Automated contract tests |
| `docs/SIGNAL_FLOW.md` | L3 | This document |

---
**END OF LAYER 3 SIGNAL FLOW ARCHITECTURE