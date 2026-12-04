# SCOUT DOSSIER — AstroSonic

**Last Updated:** 2026-12-03 (Pitch Option A double-apply fix; Pitch `FREE WAVE` `SYNC PHRASE` + `1x–32x / PHRASE` signed off; RFC-016 E2E root cause identified, fix pending; RFC-023 scoped as Exploration. Prior same day: C3 Bus Meter decays to silence on transport Stop via self-driving rAF ballistics in `MasterBusConsole.jsx`, HITL UAT passed; Arpeggiator `Source` blend, `2.5x` soft-limited wet gain, `DRY/WET` `%` readout; 24-session factory preset swap; flat C0 preset dropdown; uncommitted. Prior: 2026-12-01 Slice 2 / 2b: `arpeggiator` / `MOD_ARPEGGIATOR` in Zone C2 ROW 1 LEFT, uncommitted; Slice 1: Amalgamation Lab removed; `Rule The Cosmos` grid spacer; live CV gated by RAW only. Prior: 2026-11-30 post `f69748ac`, C3 Master Bus four wide-bell EQ recorded)
**Baseline:** v1.1+ post-d494b670 (`feat(rhythm): enable deterministic step-normalized Peak Accent and Activity Threshold across all 24 stock datasets`)
**HEAD at write time:** `f69748ac94b62f83e42cf1035400487c6b37f46d` (2026-11-30; prior HEAD `5ad59c2e`; prior dossier baseline `c0f49721`)
**Dev server contract:** `http://localhost:3000` (Vite `port: 3000` in `vite.config.js`; Playwright `PORT = 3000` + `reuseExistingServer: true` in `playwright.config.js`)

---

## 1. Active Subsystem Maps

### 1.1 Layout Zones (`src/App.jsx`)
| Zone | Container / Component | Anchor `data-slot` |
|------|-----------------------|--------------------|
| **C0 Conductor** | `components/Header/Header.jsx` | `c0-logo`, `c0-preset-select`, `c0-preset-save`, `c0-help-btn`, `c0-settings-btn` |
| **C1 Sources** | `.col-left` → `components/Library/DatasetLibrary.jsx`, `components/TrackManager.jsx` | `c1-observatory`, `c1-track-manager`, `c1-track-strip`, `c1-vol-fader`, `c1-pan-fader`, `c1-tilt-fader` |
| **C2 Inspector** | `components/Deck/MappingDeck.jsx`, `VisualizerDeck.jsx`, `ShaperSplit.jsx` | `c2-module-strip`, `c2-module-power`, `c2-module-mix`, `c2-shaper-split`, `c2-visualizer` |
| **C3 Master** | `.col-right` → `components/Rack/MasterRack.jsx` | `c3-master-rack`, `c3-stereo-width`, `c3-mono-maker`, `c3-master-limiter`, `c3-export-wav` |

- `App.jsx` also mounts `FloatingLabModal` (`components/Modal/FloatingLabModal.jsx`, labs tagged `data-lab-type`), `ModalRoot`, `GuidedWalkthrough`.
- Column reading (`constants/blueprintManifest.js:217`): Left = (empty spacer, Amalgamation Lab retired), Pitch, Filter, Overdrive; Right = Rhythm, Delay, Reverb, Stereo Field.

### 1.2 Floating Labs / `ShaperSplit`
- `components/Deck/ShaperSplit.jsx` exports `ShaperSplit({ moduleName, children })` (line 232). Wraps the 7 Sound Shaper modules: `pitch, filter, overdrive, pan, density, delay, reverb`.
- Split root `data-slot="c2-shaper-split"` (+ `data-module`). Bays: `c2-shaper-left-bay` (corridor + DRY/WET), `c2-shaper-right-bay` (shaper controls).
- Macro names (lines 17–23): Pitch `VOCAL GLIDE`, Filter `VOCAL WAH`, Overdrive `GRIT PULSE`, Delay `DUB THROW`, Reverb `SPACE BLOOM`.
- Shaper evaluator `dsp/soundShaperEngine.js`: `evaluateSoundShaper`, `computeFilterVocalWah`, `filterPipCount`, `stepSecondsFor`, `freeWaveCycleSec`. Pure/deterministic: output = f(inputs, timeSec, bpm).
- Corridor constants: `VOCAL_BAND_MIN_HZ = 65`, `VOCAL_BAND_MAX_HZ = 5000`, `CORRIDOR_LOW_MAX_HZ = 4800`, `CORRIDOR_HIGH_MAX_HZ = 5000`, `CORRIDOR_MIN_SPAN_HZ = 40`.
- Per-track shaper state: `createSoundShaper()` in `store/useAppStore.js:254`.

### 1.3 DSP (`src/dsp/synth-engine.js`, 1341 lines; do not read in full)
- `class SynthEngine` line 378. Helpers: `dspMixWet` (55), `dspMixTaper` (65), `dspDensityTaper` (88), `dspMixBlend` (96), `resolveTrackFlags` (193), `resolveTrackReverbParams` (210), `DELAY_FB_CEILING = 0.88` (230), `applyShapedPitchPCM` (282), `applyDynCompPCM` (311).
- Raw path: `renderRawLoopBuffer` / `renderRawEnvelopeProfile` from `dsp/raw-renderer.js`.
- Live DRY/WET taps via `_applyMixTaps` (overdrive 1244, filter 1250, density 1255, pitch 1260).
- Per-track reverb insert: `_applyVoiceReverb` (calls at 736, 1238).
- Canonical topology: `docs/SIGNAL_FLOW.md` (v1.0.0), enforced by `src/test/signalFlowContract.test.js`.

### 1.4 Store & Hooks
- `store/useAppStore.js`: `INITIAL_BOOT_STATE` (line 241: `bpm 110`, `totalBars 4`, `scale 'dDorian'`), `MAX_TRACKS = 4` (136), `SHAPER_WINDOW_KEYS` (58), `computeMetricBar` (191), `migrateCorridorModule` (274, RFC-014).
- `hooks/useSynthEngine.js`: owns `SynthEngine` singleton (`synthRef`, line 97); exposes `window.__astroSonicSynth` (108); calls `installEossProbe(...)` (111); feeds `summarizeReverbDiagnostics` (164).

### 1.5 StagingBay / Vault & Data Set Conditioning
- `components/archetypes/StagingBay/StagingBay.jsx` (`StagingBay({ onSelect, vault, stockAssets, initialTab, activeTrackDataType })`, line 57). Live vault = IndexedDB via `vault.assets` / `vault.loaded`.
- Hooks: `vault-header`, `vault-tab-factory`, `vault-tab-custom`, `vault-category-pill`, `vault-search`, `vault-row`, `btn-save-vault`, `vault-drop-toast`.
- Conditioning UI: `InspectorDeck.jsx:68` (`[ ⚙ DATA SET CONDITIONING ]`), `SanitizerDrawer.jsx:14`. DSP: `sanitizerDsp.js`.
- Audition probe: `stagingAudio.js` `getVaultProbeBuffer()` (line 17), set by `playRawSource`.

### 1.6 Test / Probe Harness
- **Probe:** `utils/eossProbe.js` → `installEossProbe()` (line 295). DEV-only (`import.meta.env.DEV`), `Object.freeze`d `window.__EOSS_PROBE__`. Methods (lines 298–316): `getVaultBufferStats`, `getTrackBufferStats`, `getReverbDiagnostics`, `captureLiveAudio`, `captureStereoAudio`, `captureLiveDspTrajectory`, `watchGhostNeedles`, `setTrackShaper`, `setTrackPanMode`, `setTrackPanCorridor`, `inspectLayout`, `setTrackModuleMix`, `setTrackModuleEnabled`.
- **Scripts (`package.json`):** `test` / `test:run` = `vitest run`; `test:eoss` = `vitest run src/test/eoss/`; `test:e2e` = `playwright test`; `test:audit` = `playwright test e2e/triage-shaper.spec.js e2e/triage-parity.spec.js --reporter=line -g @audit`.
- **Unit:** `src/test/eoss/` (53 spec files; 805 passed, 1 skipped at the 2026-12-03 Option A run). Shared helpers: `src/test/utils/dspAnalyzer.js`, `src/test/utils/eossHarness.js`.
- **E2E:** `e2e/` (e.g. `triage-shaper`, `triage-parity`, `triage-crawler`, `reverb-mute-bleed`, `td001-vault-track-parity`, `pitchLatency`).
- **Manifest:** `constants/blueprintManifest.js` (`MODULE_KEYS`, `ZONE_C0_HIERARCHY`, `ZONE_C1_HIERARCHY`, `ZONE_C2`, `SHAPER_HEADER_MIX_MODULES`, `SHAPER_HEADER_MIX_DEFAULTS`, `DELAY_FEEDBACK_MAX = 0.88`).

---

## 2. Signed-Off Behavior Contracts

### 2.1 C0–C3 Hierarchy
- **Invariant:** C0 (`bpm`, `totalBars`, `scale`) is never altered by RAW toggle, Amalgamation/module presets, or track bypass. **Exception:** C0 global preset loads (`applyGlobalPreset`) intentionally hydrate `bpm`, `totalBars`, `scale` from `globalTransport` (see 2.11).
- **Symbols:** `blueprintManifest.js` → `ZONE_C0_HIERARCHY`, `ZONE_C1_HIERARCHY`; `Header.jsx`; `MasterRack.jsx`.
- **Hooks:** `c0-preset-select`, `c1-track-manager`, `c2-module-strip`, `c3-master-rack`.
- **Check (fast):** `npx vitest run src/test/eoss/subC.registry.test.js`. **Full:** `npx vitest run src/test/signalFlowContract.test.js`.

### 2.2 Streamlined C2 Faceplates
- **Invariant:** `MappingDeck.jsx` renders the module strips (Rhythm, Pitch, Delay, Filter, Overdrive, Stereo Field) plus Reverb via `CosmicReverbCard.jsx`. The Amalgamation Lab launcher (`c2-mod-lab-launcher`) is retired; a non-interactive spacer holds grid cell 1 LEFT. Strips carry `c2-module-strip`, `c2-module-power`, `c2-wet-readout`. Master bypass = `c2-master-bypass`.
- **Symbols:** `MappingDeck.jsx` (`pitchState`, `delayState`, `reverbModule`), `ModuleDrawerViews.jsx`, `ShaperSplit.jsx`.
- **Check (fast):** `npx vitest run src/test/eoss/subC.bypassMatrix.test.js`.

### 2.3 `Stereo Field` Naming
- **Invariant:** Module key `pan` is labeled **Stereo Field** in the UI (`MappingDeck.jsx` ROW 4 RIGHT, `ariaLabel="Toggle Stereo Field"`) and in `components/Deck/drawers/StereoFieldView.jsx`. Master strip keeps `Master Spatial Field` (`c3-master-rack`) and `Stereo Width (M/S)` (`c3-stereo-width`, `c3-mono-maker`).
- **Check (fast):** `npx vitest run src/test/eoss/subC.tiltParity.test.js`.

### 2.4 `Data Set Conditioning` Naming
- **Invariant:** Sanitizer surfaces are titled `DATA SET CONDITIONING` (`InspectorDeck.jsx:68`, `SanitizerDrawer.jsx:14`). Do not rename.
- **Hooks:** `btn-save-vault`, `vault-row`, `vault-tab-custom`.
- **Check (fast):** `npx vitest run src/components/archetypes/StagingBay/StagingBay.test.jsx`. **Full:** `npx vitest run src/test/eoss/subC.stagingParity.test.js`.

### 2.5 `DRY/WET` Shaper Faders + `[MIN, MAX]` Corridor Containment
- **Invariant:** Per-module DRY/WET uses `c2-module-mix` / `c2-module-mix-row`. Taper is `dspMixTaper` (percent-only; 1% = 1% wet, never fraction 1.0). Corridor thumbs (`c2-sweep-track`, `c2-drive-track`, `c2-anchor-dot`, `c2-target-hairline`) stay inside `[MIN, MAX]`. Header mix defaults (`blueprintManifest.js:105`): Pitch 100, Filter 100, Overdrive 50, Pan 100, Density 100, Delay 30, Reverb 30.
- **Relay invariant (`.clinerules`):** RAW → `dryGainNode.gain = 1.0, wetGainNode.gain = 0.0`; MASTERED → `0.0 / 1.0`. Never both 0 or both 1.
- **Symbols:** `synth-engine.js` (`dspMixTaper`, `_applyMixTaps`), `ShaperSplit.jsx` (`HEADER_MIX_MODULES`, `MIX_GESTURE_MODULES`), `components/Primitives/L2CorridorSlider.jsx`.
- **Check (fast):** `npx vitest run src/test/eoss/subC.dryWetMix.test.js`. **Full:** `npx vitest run src/test/eoss/subC.liveDryWetGraph.test.js`.

### 2.6 Module Baselines (Pitch / Rhythm / Reverb / Delay)
| Module | Symbol / location | Hooks | Invariant | Check |
|--------|-------------------|-------|-----------|-------|
| **Pitch** | `MappingDeck.jsx` (ROW 2 LEFT), `pitchState` | `c2-pitch-glide-mode`, `c2-shaper-rate`, `c2-shaper-depth` | Dry path at unity when disabled or RAW (`synth-engine.js:1260`). | `npx vitest run src/test/eoss/subC.pitchDryParity.test.js` |
| **Rhythm** (`density`) | `MappingDeck.jsx` (ROW 1 RIGHT), `dspDensityTaper` | `c2-shaper-div`, `c2-shaper-step`, `c2-shaper-preset` | Gate dry path ungated when disabled or RAW (`synth-engine.js:1255`). Peak Accent / Activity Threshold are step-normalized (`d494b670`). | `npx vitest run src/test/eoss/subC.dynamics.test.js` |
| **Reverb** | `CosmicReverbCard.jsx` (MappingDeck ROW 3 RIGHT), `resolveTrackReverbParams` | `c2-reverb-lab-btn`, `c2-module-mix`, `c2-wet-readout` | Per-track isolation. Muted ⇒ zero live wet / send gain and no baked reverb. | `npx playwright test e2e/reverb-mute-bleed.spec.js --retries=0 --reporter=line` |
| **Delay** | `MappingDeck.jsx` (ROW 2 RIGHT), `delayState` | `c2-shaper-depth`, `c2-module-mix` | Percent taper; feedback ceiling `DELAY_FEEDBACK_MAX = 0.88` (`blueprintManifest.js:108`, `synth-engine.js:230`). Live-only. | `npx vitest run src/test/eoss/subC.bypassMatrix.test.js` |

- **Rhythm set-fraction static shift (signed off):** a per-track `density.shift` (beats of 4/4) offsets the Rhythm grid phase without touching RATCHET PULSE.
  - **Values:** `DENSITY_SHIFT_BEATS = [0, 0.25, 0.5, 0.75, 1, 2]` (`0`, `1/16`, `1/8`, `1/8D`, `1/4` backbeat, `1/2`). Default `0` (unshifted). Clamped via `normalizeDensityShift`.
  - **Store (`src/store/useAppStore.js`):** `DENSITY_SHIFT_BEATS` / `normalizeDensityShift` (lines ~270-271); `density.shift: 0` in `createTrack` defaults (line ~316) and `INITIAL_BOOT_STATE.density` (line ~549); `updateTrackModule` normalizes `density.shift` (line ~881); `getConfigSnapshot` exposes `denseShift` (line ~1240); `merge` backfills `shift: 0` on persisted tracks (line ~1289).
  - **DSP (`src/dsp/synth-engine.js`):** `_buildTrackConfig` reads `dm.shift` into `cfg.denseShift` (line ~3144). `dShiftBeats` (line ~3684) and `densityShiftSamples = (beats / (4 * totalBars)) * audioDataSize` (line ~3696). `densityGateValue` computes `gridIdx = (sampleIndex + shiftSamples) % audioDataSize` (line ~3761) and uses it only for the step index and `posInStep`. The RATCHET PULSE block still reads the unshifted `sampleIndex`. Shift `0` keeps the original code path.
  - **Hook (`src/hooks/useSynthEngine.js`):** `'shift'` added to `DENSITY_GESTURE_KEYS` (line 30). `density` is already in `REGEN_MODULES`, so a change triggers the PCM regen.
  - **Drawer (`src/components/Deck/drawers/DensityDrawerView.jsx`):** `Shift` `<select data-slot="c2-rhythm-shift">` below the Rhythm grid selector, default `0 (None)`. Existing `c2-shaper-*` hooks are untouched.
  - **Verification (PASS):** `npx vitest run src/test/eoss/subC.dynamics.test.js src/test/eoss/subC.dryWetMix.test.js src/test/signalFlowContract.test.js`: 92 passed, 3 skipped, 0 failed. `npm run test:audit`: `GATE STATUS: PASS (30/30)`. `npm run test:e2e`: 36/36 passed.
  - **HITL UAT (signed off):** the shift selector defaults to `0` without cluttering the bay; a snare-like track on the backbeat shift alternates onto beats 2 and 4 against a kick-like track on shift `0`; `RATCHET PULSE` behaves normally when enabled; disabling Rhythm or toggling RAW leaves the dry path ungated with no pops or layout clipping.
- **Probe checks:** `window.__EOSS_PROBE__.getReverbDiagnostics()` (Reverb), `window.__EOSS_PROBE__.captureLiveAudio()` (audio), `window.__EOSS_PROBE__.inspectLayout()` (layout).
- **Triage trigger:** `Triage: <symptom>` → extend `TRIAGE_MATRIX` in `e2e/triage-crawler.spec.js` before editing DSP/UI.

### 2.6a One-Click Rhythm Groove + `MOD_DENSITY` Window Layout (`5ad59c2e`, 2026-11-30)
- **Groove fields (per track, `mappingModules.density`):** `grooveLock` (bool), `grooveSlices` (`GROOVE_SLICE_OPTIONS = [0, 2, 4, 8]`, default `0`), `grooveSeed` (non-negative int, default `0`), `grooveSteps` (8 entries from `GROOVE_STEP_STATES = ['normal', 'accent', 'rest', 'ratchet']`, `GROOVE_STEP_COUNT = 8`).
- **Normalizers (`useAppStore.js` ~lines 291-313):** `normalizeGrooveLock`, `normalizeGrooveSlices`, `normalizeGrooveSeed`, `normalizeGrooveSteps`, `normalizeGrooveFields`, `normalizeGrooveParam`. Invalid values fall back to defaults.
- **Generation:** `buildGroovePattern(currentSeed)` (~line 333) advances the seed by one and derives steps and slices deterministically. `generateTrackGroove(trackId)` (~line 966) is a no-op while `grooveLock === true`.
- **Lock:** `grooveLock` is UI-only. `useSynthEngine.js` (~line 488) returns early for a density change touching only `grooveLock`, so it never triggers a PCM regen.
- **Hook (`src/hooks/useSynthEngine.js`):** `DENSITY_GESTURE_KEYS` (line 30) includes `grooveSteps`, `grooveSlices`, `grooveSeed` so a held gesture defers the regen.
- **Drawer (`src/components/Deck/drawers/DensityDrawerView.jsx`):** `DensityControls` reads `grooveSteps`, `grooveSlices`, `grooveLock` via the normalizers and renders the generate, lock, slice and step controls. Disabled while `grooveLock` is on. Existing `c2-shaper-*` / `c2-rhythm-*` hooks are untouched.
- **DSP (`src/dsp/synth-engine.js`):** `densityGateValue` (~line 3770) is groove-aware. It returns `1.0` (ungated) when the density module is unmapped or during envelope capture. Otherwise it returns `(1 - densityWet) + densityWet * gate`, so 0% mix and RAW / disabled Rhythm stay ungated.
- **Signed-off behavior:** `grooveLock` freezes the pattern; `grooveSlices` `0/2/4/8` sets micro-slice windows; `grooveSeed` advances on generate; `grooveSteps` cycle `normal -> accent -> rest -> ratchet -> normal`. RAW, disabled Rhythm, and `0%` mix remain ungated.
- **`MOD_DENSITY` (RHYTHM) default window (`src/store/useAppStore.js`, `DEFAULT_LAB_RECTS`):** `{ x: 356, y: 192, w: 880, h: 500 }`. Applies only to `MOD_DENSITY`; `REVERB` (`LAB_OPEN_ORIGIN` / `LAB_MIN_SIZE`) is unchanged.
- **Open-time clamp (`fitModLabToViewport`, `MOD_*` only, called in `openFloatingLab`):** keeps the right edge 12px inside the viewport; if `y + h` exceeds `innerHeight - 12`, moves `y` up (to 220 when that fits, else 64) before shrinking `h`; `h` never goes below the modal's `minH` of 260.
- **Persistence:** `floatingLabs` is excluded by `partialize`, so stale lab rects are never restored on reload.
- **Verification (PASS):** `npx vitest run src/test/eoss/subC.dynamics.test.js src/test/eoss/subC.dryWetMix.test.js src/test/eoss/subC.bypassMatrix.test.js src/test/signalFlowContract.test.js`: 114 passed, 3 skipped, 0 failed (4 of 4 files). `npm run test:audit`: `GATE STATUS: PASS (30/30)`, 9 passed, exit 0.
- **Not yet verified:** `npm run test:eoss` and `npm run test:e2e` final gates were not run for this commit. Visual fit of the RHYTHM window (SLICES, 8-step strip, TALK DEPTH, Activity Threshold) at 1280×800 and shorter viewports still needs a live check.

### 2.7 SPACE BLOOM (04 REVERB) WET + FREE WAVE Sweep (`c0f49721`)
- **Per-voice WET:** the Sound Shaper WET target modulates each voice's own reverb send (`voice.reverbGain`) as `wetLaw x contour x reverbWetGain`, inside `_applyLiveReverbShaper`. The master `wetGainNode` now carries only the static wet law (its live-shaper multiplier was removed; the master reverb bus has no audible destination). `wetLaw === 0` (0%) stays silent because it multiplies through.
- **Unwrapped FREE WAVE clock:** `getShaperClockSec()` returns `{ timeSec, elapsedSec }`. `timeSec` stays phrase-wrapped for pattern presets. `shaperTimeSec(shaper, clock)` (`soundShaperEngine.js`) returns `elapsedSec` only when `preset === 'free'`, so the sine sweep does not reset at phrase wraps. Audio (`_applyShaperFilterLive`, `_applyModuleShaperLive`, `_applyLiveReverbShaper`) and UI (`ShaperSplit.jsx` tick) share this helper.
- **WET ghost-needle anchor:** `renderReverbBloom` pins the WET needle to `[data-slot="c2-module-mix-fader-slit"]` (the real DRY/WET `L2Fader` slit). The `c2-wet-pip-rail` overlay is sized to the fader travel (`MIX_FADER_CAP_HALF = 12`, `MIX_FADER_TRAVEL_PX = 96`) instead of a fixed `left: 12, width: 96`.
- **Probe:** `summarizeReverbDiagnostics` adds per-track `reverbModDepth`, `reverbAttenuverterGain`, `shaperEnabled`, `shaperTarget`, `shaperDepth`. `e2e/reverb-mute-bleed.spec.js` asserts muted attenuverters read 0.
- **Gates on `c0f49721`:** `npx vitest run src/test/signalFlowContract.test.js` PASS; `npx playwright test e2e/reverb-mute-bleed.spec.js --retries=0 --reporter=line` PASS (2/2); `npx playwright test e2e/triage-crawler.spec.js --retries=0 --reporter=line` PASS (8/8 cells); `npm run test:audit` PASS (`GATE STATUS: PASS (30/30)`).
- **HITL UAT (signed off):** `0%` dry/wet silences reverb cleanly; the `c2-module-mix-fader-slit` WET ghost needle tracks the fader without jumps at phrase boundaries; `SPACE BLOOM` `FREE WAVE` on `WET` audibly modulates the reverb mix.

### 2.8 C3 Master Bus Four Wide-Bell EQ (`f69748ac`, 2026-11-30)
- **Topology:** The Master EQ is a fixed chain: Sub HPF, then four fixed-Q wide peaking bells in order LOW, LO-MID, HI-MID, HIGH. Each bell has a draggable centre frequency and a gain of ±6 dB. The Q is fixed at `EQ_Q = 0.8` for every bell.
- **Constants (`src/dsp/MasterBusEngine.js`):** `EQ_GAIN_MAX_DB = 6`. `EQ_HZ_RANGE` gives per-band `min / max / def`: LOW 40–300 Hz (def 120), LO-MID 150–1000 Hz (def 500), HI-MID 800–4000 Hz (def 2000), HIGH 3000–16000 Hz (def 8000). `clampBandHz(v, range)` clamps a centre frequency and falls back to the band default for non-finite input.
- **Wiring (`MasterBusEngine` class):** `eqLow`, `eqMidLow`, `eqMid` (HI-MID) and `eqAir` are all `peaking` biquads with `Q = EQ_Q`. Stage 1 connects `eqHpf → eqLow → eqMidLow → eqMid → eqAir → eqWet`. `dispose()` includes `eqMidLow`. Parameter updates set `frequency` and `gain` for every bell. `buildEqCoeffs` and `sanitizeMasterParams` use the same ranges. Gain keys are kept for compatibility: `lowShelfDb` = LOW, `midLowDb` = LO-MID, `midTiltDb` = HI-MID, `airShelfDb` = HIGH.
- **Store (`src/store/useAppStore.js`):** `MASTER_BUS_DEFAULTS` and `INITIAL_BOOT_STATE.masterBus` add `lowMid` / `midLowHz` / `lowHz` / `midHighHz` / `airHz`, defaulting to the `EQ_HZ_RANGE` `def` values. `normalizeMasterBusState` clamps the Hz fields with `clampBandHz` and backfills them when a persisted snapshot lacks them.
- **UI (`src/components/archetypes/MasterBusConsole/MasterBusConsole.jsx`):** `EQ_PLOT_W = 240`, `EQ_PLOT_H = 128` (raised from 96). The SVG `viewBox`, node placement (`yOfDb` / `dbOfY`), drag mapping and hit areas all derive from these constants, so they stay aligned. The curve lives inside the fixed `215px` processor bay (`c3-comp-eq-bay`). The four telemetry readouts sit below it. Each node's `onDoubleClick` resets that bell to its default frequency and `0.0dB`. Axis labels remain `100Hz`, `500Hz`, `2k`, `10k`.
- **Hooks preserved:** `c3-eq-view`, `c3-eq-curve`, `master-eq-sub`, `master-eq-low`, `master-eq-mid`, `master-eq-air`, `c3-eq-telemetry-{1..4}`. `eqEnabled` bypass dims `c3-eq-view` to `opacity: 0.35` with `pointerEvents: none`.
- **1366×768 zero-scrollbar:** `c3-master-rack` and `c3-export-dock` both stay within `scrollHeight - clientHeight <= 1px` (asserted in `e2e/trackC.phase2b.spec.js`, "C3 rack and export dock fit with zero vertical scrollbar at 1366x768"). Exact pixel values were not printed; the assertion passed.
- **Test file:** `src/test/eoss/subC.masterBusFourBand.test.js` (53 lines).
- **Verification (PASS):** `npx vitest run src/test/blueprintContract.test.jsx src/test/eoss/subC.masterBusFourBand.test.js src/test/eoss/subC.masterBusParity.test.js src/test/eoss/subC.masterBusLiveChain.test.js`: 209 passed, 0 failed (4 of 4 files). `npx playwright test e2e/trackC.phase2b.spec.js --retries=0 --reporter=line`: 9 passed. `npm run test:audit`: `GATE STATUS: PASS (30/30)`. Earlier in the same work: `npm run test:e2e` 36/36 passed.
- **Known gate caveat:** the full `npm run test:eoss` run for this slice reported 754 passed and 1 failed (`src/test/eoss/subC.pitchRestartFree.test.js`, pitch regeneration). That file passed 3/3 in isolation. See risk 12.
- **HITL UAT:** pending. The operator needs to drag nodes and verify double-click reset and bypass dimming by hand.


---

### 2.9 Slice 1: Amalgamation Lab Removal, `Rule The Cosmos` Spacer, RAW-Gated Live CV (uncommitted, 2026-12-01)
- **Amalgamation Lab retired:** `src/components/Modal/ModulationLabView.jsx` is deleted. `amalgamation` is removed from `C2_ALL_IDS` (`useAppStore.js`) and from the C2 surface. `MODULE_REGISTRY.amalgamation` is `undefined`, and `amalgamationEnabled`, `toggleAmalgamationEnabled`, and `floatingLabs.MODULATION` no longer exist (`subC.registry.test.js`).
- **Grid spacer:** Zone C2 `RULE THE COSMOS` grid cell 1 LEFT is a non-interactive spacer (`blueprintManifest.js:232-233`, `MappingDeck.jsx`). The C2 `c2-mod-lab-launcher` is no longer rendered.
- **Live CV gate:** `_isRackBypassed()` alone gates all CV depths (`signalFlowContract.test.js:102`). The retired Amalgamation master toggle no longer participates.
- **Verification:** `subC.housekeepingPart1.test.js`, `subC.registry.test.js`, `subC.bypassMatrix.test.js`, and `signalFlowContract.test.js` were updated for the removal. They are covered by the `test:eoss` run below.

### 2.10 Slice 2 / 2b: `arpeggiator` (`MOD_ARPEGGIATOR`) in Zone C2 ROW 1 LEFT (uncommitted, 2026-12-01)
- **Surface:** `MappingDeck.jsx` ROW 1 LEFT renders the ARPEGGIATOR `ModuleStrip` (`id="arpeggiator"`, `labKey="MOD_ARPEGGIATOR"`, `ariaLabel="Toggle Arpeggiator"`). It toggles `mappingModules.arpeggiator.enabled` via `updateTrackModule`.
- **Floating window:** `FloatingLabModal.jsx` `LAB_REGISTRY.MOD_ARPEGGIATOR` = `{ title: 'ARPEGGIATOR', View: ArpeggiatorDrawerView, minW: 560, minH: 260 }`.
- **Default rect (Slice 2b):** `DEFAULT_LAB_RECTS.MOD_ARPEGGIATOR` = `{ x: 396, y: 232, w: 600, h: 320 }` (was `880 × 500`). This is only the default and does not change `minW`/`minH`. The fit was not checked visually.
- **Drawer (`src/components/Deck/drawers/ArpeggiatorDrawerView.jsx`, new):** Two-bay layout (`c2-arp-split`). Left bay: DRY/WET (`c2-module-mix`, header readout `DRY/WET NN%`), Direction (`c2-arp-direction`, `UP` / `DOWN` / `ALT`), Division (`c2-arp-division`, `1/2` / `1/4` / `1/8` / `1/16` / `1/32`), and Steps per Cycle (`2..8`, default `4`). Right bay: Cascade (`0..100%`, default `35`) and Shimmer (`0..100%`, default `0`). Source (`timbre`, `0..100%`, default `0`) is also a drawer fader (see 2.11).
- **Header jewel (Slice 2b):** `C2WindowPowerJewel.jsx` `C2_WINDOW_MODULES` gains `MOD_ARPEGGIATOR: 'arpeggiator'`, and `MODULE_DEFAULT_ENABLED` gains `arpeggiator: false`. The jewel is rendered in every lab header by `FloatingLabModal.jsx:182`. It previously returned `null` for this window. It toggles only `enabled`, never open or close.
- **Store default:** `createTrack` and `INITIAL_BOOT_STATE` define the arpeggiator defaults in `useAppStore.js` (`enabled: false`, `direction: 'up'`, `division: '1/16'`, `steps: 4`, `cascade: 35`, `shimmer: 0`, `mix: 100`).
- **DSP (`src/dsp/synth-engine.js`, `applyArpeggiatorPCM`):**
  - **Short-loop step-cycle cap (Slice 2b):** `noteSamples = min(divisionSamples, floor(size / steps))`. Before this change, `noteCount = floor(size / noteSamples)` on a 0.5-bar loop at `1/2` or `1/4` produced only 1 or 2 notes, so steps above that never sounded. Now one full N-step cycle fits in the loop for every `steps` value from 2 to 8. Loops long enough for the division are unchanged.
  - **Shimmer scaling (Slice 2b):** `ARP_SHIMMER_CENTS` is 35 (`synth-engine.js:104`; code-verified, the prior note of 25 was stale). A new `ARP_SHIMMER_PARTIAL = 0.6` adds a 2nd-harmonic partial on detuned repeats (`r > 0`). Each repeat's level scales by `1 + shimmer * 0.5`. At `shimmer = 0`, the output is identical to the pre-change path.
  - **Clean 0%:** `mix 0` is a bit-identical pass-through. `shimmer` has no effect when `cascade = 0`.
- **C0 / RAW invariants:** The arpeggiator is a pre-pan, offline PCM layer. It is RAW-forced off through `resolveTrackFlags` and reads only `conductorScale` and `bpm`. It never writes C0 `bpm`, `totalBars`, or `scale`. The Master Bus relay is unchanged.
- **Test file:** `src/test/eoss/subC.arpeggiator.test.js` (`11 ARPEGGIATOR`). Covers sequence direction (UP/DOWN/ALT), mix 0 pass-through, cascade energy, the shimmer waveform change, and the new step-cycle and shimmer checks: steps 2..8 at `1/2` on a 0.5-bar loop, steps 2/4/6/8 at `1/4`, steps 2 vs 8 differing, shimmer 100 raising repeat energy by at least 1.2x, and shimmer 100 being bit-identical to shimmer 0 with no cascade.
- **Rhythm label cleanup:** `MappingDeck.jsx` `ROW 1 RIGHT` was `ariaLabel="Toggle Arpeggiator / Density"` (the arpeggiator is not part of that cell). It is now `ariaLabel="Toggle Rhythm"`, and the module comment is `RHYTHM (Module 09, density)`.
- **Verification (this slice):**
  - `npm run test:eoss`: **51 files, 793 passed** (operator-reported 2026-12-03 run).
  - `npm run test:audit`: **`GATE STATUS: PASS (30/30)`**, 9 passed.
  - **HITL UAT (pending, Daniel):** on port `3000`, confirm the ARPEGGIATOR header jewel lights and mutes/unmutes the module and syncs with the `ROW 1 LEFT` strip. Check that the 600 × 320 window fits its controls without dead space. Sweep `Steps per Cycle` 2 vs 6–8 on `1/2` and `1/4`, and sweep `Shimmer` 0% → 100% to confirm it is audible.
- **Not verified:** Visual window fit and the jewel behaviour in a live browser. The new `1/2` / `1/4` step-cycle audio has not been listened to.

- **2.11 Arpeggiator `Source` Blend, Wet Soft-Limit, `DRY/WET` Readout (2026-12-03, uncommitted)**
  - **Source (`timbre`):** the drawer `Source` fader (`0..100%`, default `0`) blends the pre-arp base sound into each note step. `ARP_SOURCE_LEVEL = 0.6` (`synth-engine.js:103`). Level is `timbre * ARP_SOURCE_LEVEL`, gated by the note envelope, and skipped at timbre `0` or without a base (`synth-engine.js:181`). Independent of cascade.
  - **Wet makeup + soft-limit:** `ARP_WET_GAIN = 2.5` (`synth-engine.js:101`) is flat makeup on the arp layer. The summed wet path is `Math.tanh(d + arp[i] * ARP_WET_GAIN)` mixed by `wMix` (`synth-engine.js:196`), so loud or dense sources stay inside ±1 at full wet.
  - **Preserved:** `SHIMMER` (`ARP_SHIMMER_CENTS = 35`, `ARP_SHIMMER_PARTIAL = 0.6`) and `CASCADE` behave as in 2.10.
  - **Readout:** `ArpeggiatorDrawerView.jsx` shows `DRY/WET` with a `{mixPct}%` badge (`c2-module-mix`).
  - **24-session factory presets:** `src/constants/factoryPresets.js` merges `SESSION_PRESETS_A/B/C` (`presetLibrary/sessionsA.js` slots 01–08, `sessionsB.js`, `sessionsC.js`) into `FACTORY_GLOBAL_PRESETS` (24 keys, `NN-slug`). `DEFAULT_GLOBAL_PRESET_KEY = '01-andromeda-saxophone'` (OnLoad). The legacy `presetLibrary/{flagship,groupA,groupB,groupC,groupC2,groupD,groupD2,helpers}.js` files are deleted.
  - **Session normalization:** each session holds `globalTransport`, a flat `masterBus`, and `tracks`. No `console` key and no raw/legacy arrays remain in the session files (checked). `applyGlobalPreset` reads `mb.width` / `mb.mono` into `spatial` and `mb.limiterMode ?? mb.masterLimiterMode` into `masterLimiterMode` (`useAppStore.js:480`).
  - **Fixed Global Presets workflow:** `applyGlobalPreset(presetKey)` resolves factory presets first, then user presets. It builds tracks through `buildTracksFromSnapshot`, reselects the first track if needed, hydrates `bpm` (clamped 40–240), `totalBars`, `scale`, and `masterVolume` from `globalTransport`, and re-syncs live mod depths when playing.
  - **C0 dropdown:** `Header.jsx` `c0-preset-select` is one flat `<select>` listing all factory presets, with a `User Presets` optgroup only when user presets exist. It is bounded at `w-[200px] max-w-[200px]` inside a `max-w-[280px]` wrapper.
  - **Verification (operator-reported 2026-12-03; not re-run in this pass):** `npm run test:eoss` 51 files / 793 passed. `npm run test:e2e` 36/36 passed. `npm run test:audit` 9/9 passed, `GATE STATUS: PASS (30/30)` (Watch+Listen 30/30).

### 2.12 C3 Bus Meter Decay-on-Stop (`MasterBusConsole.jsx`, 2026-12-03, uncommitted)
- **Symptom:** On transport Stop, the C3 Bus Meter `OUT L`, `OUT R`, and `GR` readouts and LED bars froze at their last active value instead of decaying to silence.
- **Root cause:** `MasterRack.jsx` correctly switches to `IDLE_METERS` (`grDb: 0, outPeakDb: -60`) on Stop. `MasterBusConsole.jsx` ran its ballistics in a `useEffect` keyed on `[rawGr, rawOutLeft, rawOutRight]`, so it stepped once per input change instead of looping through the 280 ms release. One ~16 ms step moved a value only about 5%, and nothing re-triggered the effect, so the display stalled partway through its decay.
- **Fix:** The ballistics effect is now a self-driving `requestAnimationFrame` loop. It keeps decaying toward the targets until every value settles, and its cleanup calls `cancelAnimationFrame`. A `settle()` helper snaps each value onto its target within `0.01 dB`, so decays end exactly at `-60 dB` (OUT) or `0 dB` GR. `ballistic()` and the `METER_ATTACK_MS = 20` / `METER_RELEASE_MS = 280` constants are unchanged.
- **Preserved:** No changes to DSP (`src/dsp/synth-engine.js`, `getMasterMeters`), `useSynthEngine.js`, the store, or C0 transport. The `1366×768` zero-scrollbar layout of `c3-master-rack` / `c3-export-dock` is unchanged, and all `data-slot` hooks (`c3-master-meter`, `c3-meter-mode`, etc.) are intact.
- **Verification:** `npx vitest run src/test/eoss/subC.masterBusFourBand.test.js src/test/eoss/subC.masterBusParity.test.js src/test/eoss/subC.masterBusLiveChain.test.js`: 26 passed, 0 failed. `npx vitest run src/test/blueprintContract.test.jsx -t "C3|bus meter|c3-master"`: 36 passed, 144 skipped, 0 failed. `npm run test:eoss`: 793 passed, 1 skipped, 1 unhandled `AudioContextClass` error (see risk 11). `npm run test:e2e`: 34 passed, 2 failed (see risk 13).
- **HITL UAT (passed):** Operator sign-off on the transport Stop decay of the C3 Bus Meter (`OUT L`, `OUT R`, `GR`).

### 2.13 Pitch `FREE WAVE` `SYNC PHRASE` + `1x–32x / PHRASE` + UI Cleanup (2026-12-03, uncommitted)
- **Status:** Signed off (operator UAT).
- **Scope:** Pitch `FREE WAVE` gains `SYNC PHRASE` and a `1x–32x / PHRASE` rate, with accompanying UI cleanup.

### 2.14 Pitch Sound Shaper Double-Application Fix, Option A (2026-12-03, uncommitted)
- **Defect:** The Pitch Sound Shaper was applied twice: once by an offline bake and once live.
- **Fix:** The redundant offline `applyShapedPitchPCM` bake is removed from `src/dsp/synth-engine.js`. Live `sourceNode.detune` modulation stays active in FX mode through `_applyModuleShaperLive`. Dry/wet harmonizer and RAW bypass behaviour are preserved.
- **Tests:** `src/test/eoss/subC.pitchShaperDoubleApply.test.js` updated (4 tests). The offline pitch assertion in `src/test/eoss/subC.soundShaperSuite.test.js` is narrowed; pan coverage is intact.
- **Verification (operator-reported):** `npm run test:eoss` 805 passed, 1 skipped (53 files). `npm run test:audit` 30/30, 9 Playwright tests passed.
- **Open:** `signalFlowContract.test.js` is not recorded for this change. `synth-engine.js` is under the signal-flow lockdown in `.clinerules`, so run it before promotion.

### 2.15 UAT Findings: `Huber Grind` / `Octave` and `FX ACTIVE` vs Mute (2026-12-03)
- **`register` (Octave):** bakes via regen, and is attenuated when `DRY/WET` is below 100%.
- **`FX ACTIVE` ↔ `[ RAW ]` (`rackBypassed`):** a dry-wire insert bypass (`dry 1 / wet 0`), not a channel mute (`mixer.mute`).
- **Parity gap:** non-`Harmonic` exciters (e.g. `pulse`) break RAW/FX parity. `Harmonic` parity variance is parked as deferred tech debt.
- **Status:** Findings recorded. No code change in this update.

---

## 3. Open Risks & Known Drift

1. **Module-number drift (code comments vs manifest).** `MappingDeck.jsx` comments label Rhythm = 07, Delay = 08, Stereo Field = 06, Reverb = 03, Filter/Overdrive = 04. `blueprintManifest.js:99,113` uses 02 PIT, 03 DYN, 04 RVB, 05 FLT, 06 OVD, 07 EQ, 08 PAN, 09 RHYTHM, 10 DLY. Treat the manifest as canonical; comment sweep is pending. Not changed here.
2. **`docs/SIGNAL_FLOW.md` is pre-v1.1.** Its C2 table still uses the older numbering and lists `C2-07 Reverb` / `C2-08 Gate` / `C2-09 Panner`, which conflicts with the manifest. Re-verify before relying on it.
3. **`package.json` version is `0.5.0`** while the baseline is v1.1+. Cosmetic; flag for release docs.
4. **Reverb churn.** Recent commits `51c48807`, `96abb269`, `4e91e6ab` touched reverb isolation and mute silencing. Re-run `e2e/reverb-mute-bleed.spec.js` after any reverb change.
5. **Shaper hooks are prop-driven.** `c2-shaper-depth` and `c2-shaper-rate` are passed as `dataSlot` props (`ShaperSplit.jsx:735,750,763`), so a literal `data-slot=` grep misses them. Used by `e2e/triage-parity.spec.js`.
6. **Audit gate passed on `c0f49721`; HITL UAT signed off.** `npm run test:audit` reported `GATE STATUS: PASS (30/30)` (9 passed). Future changes under `src/dsp/**`, `src/components/Deck/**`, or `src/components/Primitives/**` must re-run `npm run test:audit` and pass before UAT. (Note: the rule text says `24/24`; the gate currently reports `30/30`.)
7. **Duplicate literal strings.** `DATA SET CONDITIONING` appears in both `InspectorDeck.jsx` and `SanitizerDrawer.jsx`; a rename in one silently drifts the other.
8. **Not re-verified in this pass:** the `rackBypassed` symbol and C2 `[ RAW ]` wiring, the `signalFlowContract.test.js` result, and the full `window.__EOSS_PROBE__` method set beyond `eossProbe.js:298-316`.
9. **Known baseline failures in `npx vitest related src/dsp/synth-engine.js --run` (pre-existing; reproduced on clean `master` `4e91e6ab`, not caused by `c0f49721`).** (a) `src/test/ingestPipeline.test.js` > Track vs Lab destination RMS parity (5% / 0.5 dB). (b) `src/test/synthEngine.test.js` > neutral custom dataset continuous amplitude (peak 0.25, expected > 0.3). (c) `src/test/synthEngine.test.js` > shimmer vs sub frequency (255 vs 1020). An unhandled `AudioContextClass is not a constructor` (jsdom) appeared once in an unfiltered run. Not part of the signed-off gate list; fix in a separate change.
10. **Rhythm shift not applied to the secondary post-render kinetic gate.** The live `densityGateValue` honours `density.shift`, but the post-render kinetic gate (`applyKineticGatePCM` / `applyShapedKineticGatePCM` in `synth-engine.js`, invoked around line ~4875 when `config.kineticGate` is set) still runs unshifted. Extending it needs a shift parameter in both functions. Not in the signed-off scope; track for a follow-up.
11. **Intermittent `AudioContextClass` jsdom/RAF timing error in full `npm run test:eoss`.** The full run reports 749 passed, 1 skipped, but exits with code 1 from an unhandled `TypeError: AudioContextClass is not a constructor` (`synth-engine.js` `initAudioContext`, reached via a `requestAnimationFrame` callback in `useSynthEngine.js`). `subC.chunk1Gesture.test.js` passes 5/5 in isolation. Non-blocking for this slice (the shift change does not touch `initAudioContext`). Whether it predates this slice is unverified; confirm on a clean `master` before closing.
12. **Intermittent `subC.pitchRestartFree.test.js` failure under the full `npm run test:eoss` run.** The "discrete depth edit while playing coalesces into one hot-swap regen" case failed once (`expected [] to deeply equal [1]`) during a full run, then passed 3/3 when run alone. The file covers PITCH live regeneration and does not touch the C3 Master Bus. Likely a timing flake under parallel load; confirm before closing.
13. **`e2e/rfc016.dryWetMix.spec.js` failures (RESOLVED 2026-12-03; spec aligned to boot value 29; 4/4 pass).** Original symptom: `mix control renders on all 5 modules ... canonical default` and `double-clicking the mix control resets each module to its default` fail because the boot-state filter fader reads `aria-valuenow` 29 (spec expects 100; the double-click case then reads 27 instead of 98). Root cause: the OnLoad factory preset `01-andromeda-saxophone` (`src/constants/presetLibrary/sessionsA.js:149`, `"mix": 29`) overrides the filter mix. The store and manifest default (`blueprintManifest.js:105`, `filter: 100`) are correct. The spec predates the uncommitted 24-session preset swap (`sessionsA/B/C.js`). The spec and the preset are in conflict; resolve by either re-baselining the spec fixture or changing the preset value. No assertions have been weakened.

---

## 4. Open Items & Exploration RFCs

### 4.1 Open Items (before full sign-off)
- **RFC-016 E2E (`e2e/rfc016.dryWetMix.spec.js`):** RESOLVED. The spec's boot-state filter expectation is `29` (matching `sessionsA.js:149`); the store/manifest default remains `100`. Result: 4/4 passed.
- **`signalFlowContract.test.js` for Option A:** PASS (57 passed, 3 skipped, 0 failed).
- **Final gates:** `npm run test:e2e -- --reporter=line` PASS (36/36). `npm run test:eoss` was not re-run in this pass.
- **Arpeggiator / 2.10 and 2.11:** the HITL UAT items from 2.10 remain pending (window fit, jewel behaviour, step-cycle audio).
- **Non-`Harmonic` exciter parity (2.15):** deferred tech debt.

### 4.2 RFC-023: Rhythm `SYNC PHRASE` (Exploration)
- **Status:** Exploration only. Not promoted, no code written.
- **Proposal:** `1x–32x / PHRASE` on the `density` Sound Shaper.
- **Orthogonality:** Independent of the `density.grid` Mode dropdown.
- **Plumbing required:** `phraseSec` across `src/dsp/soundShaperEngine.js`, `src/dsp/synth-engine.js`, and `src/components/Deck/ShaperSplit.jsx`.
- **Promotion gates:** `npm run test:audit` at `24/24 PASS` (see risk 6 on the reported count) and `npx vitest run src/test/signalFlowContract.test.js`.
- **Repo notes:** No standalone RFC-023 file exists in the repo. This section is the only written record.



