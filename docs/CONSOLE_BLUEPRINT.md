# AstroSonic Console Master Blueprint
**Status:** Canonical Repository Ground Truth
**Version:** 1.0 (4-Zone Hardware Console Hierarchy)

## Physical Zone Architecture

### ZONE C0: Global Conductor & Persistent Transport (Top Header Bar)
- **C0.1 Brand Hub:** Logo and version telemetry only (the inactive "Link" button was removed; Transport, BPM, Scale and Metric Bars share the freed flex space).
- **C0.2 Transport Cluster:** Play/Stop button (spacebar bound), RUNNING status indicator.
- **C0.3 Conductor Tempo:** BPM input (40–240), Tap Tempo button.
- **C0.4 Harmonic Law:** Root Key & Scale Mode selector.
- **C0.5 Metric Loop Selector:** Phrase length dropdown (0.5 to 16 Bars) with live calculated seconds readout.
- **C0.6 Master Output:** Master Volume slider (0–100%) with percentage readout.
- **C0.7 System Utilities:** Settings modal trigger, user avatar.

### ZONE C1: Sources & Multi-Track Manager (Column 1 // 390px)
- **C1.1 Observatory & Dataset Card:** Dataset library selector, cosmic observatory launcher.
- **C1.2 Channel Strip Deck:** Multi-track mixer strips (C1.2.1 .. C1.2.N).
  - Handles: Top selection handle (h-3), Volume/Pan sliders with double-click reset, Mute/Solo buttons, dataset chip portaled popover.

### ZONE C2: Channel Inspector & Insert Bay (Column 2 // Center Fluid)
- **C2.1 Visualizer Deck:** Real-time audio-visual monitor deck locked to a single active view: the currently selected track (no Mix/Track source toggle). The Phrase Waveform renders cached peaks with a 2px luminous playhead needle synchronized to transport playback.
- **C2.2 Insert Racks** (primary section header: `Rule The Cosmos`):
  - **Signal Flow Ribbon (static):** persistent 20px monospace hardware block diagram directly under the header: `IN ──► SCULPT ──► PITCH ──► DYN ──► FLT ──► DRV ──► EQ ──► DLY ──► PAN ──► RHYTHM ──► [REV] ──► OUT` (`role="img"`, `aria-label="Signal flow: input to output"`). Display only: plain `<span>` nodes, no buttons, no click-to-scroll, no hover or pointer cursor. `[REV]` is marked `post: true` (accent colour). Nodes are the 10-entry `SIGNAL_FLOW_NODES` array in `src/constants/moduleRegistry.js`. The UI rack order below does not alter DSP order.
  - **Global Rack Bypass (RAW / FX):** a sticky C2.2 header row (`sticky top-0 z-20`, `--border` underline, `--panel-bg`) holds `Rule The Cosmos` and a tactile pill `role="switch"` (`aria-checked={!rackBypassed}`, `aria-label="Toggle Master FX Bypass"`) reading `[ FX ACTIVE ]` or, when bypassed, an amber-lit `[ RAW ]`. While bypassed, the module grid is ghosted (`opacity-50 pointer-events-none`).
    - **State contract:** `useAppStore.rackBypassed` (default `false`) and `toggleRackBypass()`. It is excluded from `partialize`, so it resets on reload. It is forwarded through `getConfigSnapshot()`. Per-module state (enabled flags, faders) is never mutated, so toggling back restores the rack for instant A/B.
    - **DSP overlay:** `_buildTrackConfig` forces `mapPitch`, `mapFilter`, `mapDensity`, `enableOverdrive`, `enableEQ`, `enableDelay`, `enableReverb`, `mapPan`, `sculptSlew` and `sculptInvert` to `false` when `cfg.rackBypassed` is true. `useSynthEngine` subscribes to `rackBypassed`, regenerates every track PCM buffer, zeroes the live pan offsets (restored from module state on return) and mutes the live reverb insert.
    - **Pure telemetry baseline (custom_ datasets):** the native un-modulated baseline of every `custom_` dataset is the Ingest Lab "Pure Sub-Sine" audition (`scratchpad-synth.js`): `s` = linearly interpolated normalised sample in [0, 1]; `baseFreq = 40 * 2^(2s)` Hz (continuous 40-160 Hz, no tonic quantization); `phase += 2*PI*freq / 44100`; `out = sin(phase)`. When Pitch is active, `pitchDepth` and `pitchRegister` modulate around `baseFreq`. When Velocity, Density and Filter are all off or bypassed, the buffer is scaled by `0.25 / 0.8` (= 0.3125) after the shared 0.8 peak normalisation so the peak is 0.25 (the audition `PEAK_GAIN`). There is no separate RAW branch: Audition Sandbox == Custom Dataset All Modules OFF == Custom Dataset Master Bypass RAW.

  - **Engine State Contract - Unified Flag Resolver (B == C):** `resolveTrackFlags(track, globalConfig)` in `src/dsp/synth-engine.js` is the single source of truth for module on/off state. `isBypassed = globalConfig.rackBypassed === true`; for each of `pitch`, `velocity`, `filter`, `density`, `overdrive`, `eq`, `delay`, `reverb`, `pan`, `sculpt` the effective flag is `!isBypassed && Boolean(track.mappingModules[mod].enabled)`. `mapVelocity` is in the bypass set (identity gain `1.0` when off or bypassed). `sculptSlew` / `sculptInvert` are forced `false` when bypassed. When Pitch is off or bypassed, octave register, snap, glide, coarse / fine detune and depth are zeroed so the native dataset frequency is untouched. `_buildTrackConfig` consumes these flags exclusively and `_renderTrackPCM` has no ad-hoc bypass branch, so Master Bypass (RAW) and manually switching every module off render the identical PCM for all datasets (standard and custom).
  - **Engine State Contract - Hermetic Track Isolation:** each track render gets a fresh deep clone of `DSP_STATE_TEMPLATE` (`JSON.parse(JSON.stringify(...))`) assigned to its render state in `generateTrackBuffer`, with fresh phase accumulators, filter / slew state and a per-render seeded PRNG. No 20 ms parameter smoothing or filter state carries between tracks or renders, so a track's PCM is deterministic and identical regardless of track order or of adding, deleting or soloing sibling tracks. `removeTrack` clears solo state when the soloed track is removed and re-selects the nearest neighbour without mutating surviving tracks. The Phrase Waveform paints strictly from the viewed track's own `audioBuffer` with an absolute (non-normalised) peak scale.

  - **C2.2.1-C2.2.10 (ratified 10-module inventory, physical rack order):** 01 Sculpting (Slew Limiting + Invert Curve, consolidated; power = `sculpt.slewEnabled || sculpt.invert`; store keys `slewEnabled`, `slewAttack` 0-2000ms default 100, `slewDecay` 0-4000ms default 500, `invert` unchanged), Pitch, Dynamics, **Reverb** (Slot 03 POST-FX aux; its popover has `min-height: 290px`, flex column, 12px gap, 64px IR canvas), Filter, Overdrive, 5-Band EQ, **08 Delay**, Stereo Field, Rhythm. Per-module detail is governed by MODULE_BLUEPRINT.md.
  - **Module 08 Delay:** per-track `mappingModules.delay = { enabled: false, time: '1/8', feedback: 30, mix: 0 }`. Time divisions `1/16` (0.25 beat), `1/8` (0.5), `1/8D` (0.75), `1/4` (1.0), `1/2` (2.0) at the current BPM; Feedback 0-85% (clamped to 0.85 in the DSP); Mix 0-100%. Rendered in `_renderTrackPCM` on the mono buffer immediately after Overdrive and before Stereo Pan, using cyclic indexing `(i - delaySamples + N) % N` so echoes wrap seamlessly across the metric loop boundary, then re-normalised to a 0.8 peak. Because it lives in the per-track PCM, playback and WAV export are identical (WYSIWYG). `'delay'` is in `REGEN_MODULES` (`src/hooks/useSynthEngine.js`). Persisted sessions lacking `delay` are migrated by the store `merge` on rehydrate.
  - **Equal-Power Mix Law (Overdrive, Delay, Reverb):** every wet/dry control uses the Quarter-Sine law `theta = mix * PI/2`, `g_dry = cos(theta)`, `g_wet = sin(theta)`, `out = dry * g_dry + wet * g_wet` (replaces the linear `dry*(1-mix) + wet*mix`), so the 50% centre has no volume swell or dip. Implemented in `overdrive-engine.js`, `reverb-engine.js` and the Delay block of `_renderTrackPCM`. In Delay the wet path carries only the echo series (no dry double-sum). The 1024-sample equal-power loop crossfade, cyclic delay wrapping and master bus summing are unchanged.
  - **RMS Energy Anchor (`_applyRMSAnchor(bufL, bufR, processFn, maxDb = 6)`):** measures mean power before and after `processFn` and scales the result by `sqrt(pre/post)`, clamped to +/-6 dB (skipped if either power is below 1e-10). Mono-safe (`bufR = null`) and awaits async processors. Wraps, in `_renderTrackPCM`: Overdrive (mono), the whole Delay block including its 0.8 peak re-normalisation (mono), and Reverb in both Freeverb and IR modes (stereo). Drive, feedback and mix therefore change texture rather than perceived loudness. It does not wrap Filter, EQ or Pan.
  - **WYSIWYG Offline EQ:** `_buildTrackConfig` reads `mappingModules.eq` (`enabled`, `topology`, `low`, `lowMid`, `mid`, `highMid`, `high`) and `_applyPCMEq` renders the 5 bands (Low Shelf 60 Hz, Peaking 250 Hz / 1 kHz / 4 kHz, High Shelf 12 kHz) as RBJ Audio EQ Cookbook biquads in Float64 directly into the stereo PCM, after Reverb and before the tail wrap. Gains map 1:1 to the UI dB values (no 1.35 analog drive factor). Q by topology: Pultec 0.75 boost / 2.2 cut, API `max(0.55, 0.55 + |g| * 0.12)`, Baxandall 0.45. The filter runs two passes over the loop so IIR state is settled at the loop boundary. Because playback and WAV export read the same PCM they are identical. The live channel-strip EQ biquads are held at 0 dB (`_applyVoiceEq`) so EQ is never processed twice; `_syncVoiceFromTrack` mirrors the track EQ state onto the strip at boot. `'eq'` is in `REGEN_MODULES`, so moving an EQ fader regenerates that track's PCM only.
  - **Sanitized topologies (display labels only; internal ids unchanged):** EQ `AMER` (id `api`), `BAX` (id `baxandall`), `PULS` (id `pultec`); Overdrive `KLONE` (id `klone`). Labels live in `EQ_TOPOLOGY_LABELS` / `OVERDRIVE_DISPLAY`.
  - **Retired:** the standalone bottom `2. Data Sculpting` container (S1 Slew, S2 Invert) no longer exists; S3 Timeline Scale lives in Header C0.5.

### ZONE C3: Master Bus Center Section (Column 3 // 385px)
- **C3.1:** [RESERVED / VACATED: Musical Sync migrated to C0 Conductor Hub].
- **C3.2 Master Spatial Field:** Stereo Width (0–200%), Mono Bass Fold (<120Hz).
- **C3.3 Master Dynamics:** Master bus limiter, headroom telemetry.
- **C3.4 Delivery & Export:** Type 1 Multi-track MIDI export, 32-bit floating-point WAV bounce.

### Styling & State Contract

**2-Tier CSS Token Manifest** (defined in `styles/main.css`):

- **Tier 1 – Global Chassis Tokens (`:root, body[data-theme]`, so `var(--border)` re-resolves per theme):** `--panel-border` (= `var(--border)`), `--panel-sheen` (`linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(0,0,0,0.25) 100%)`), `--panel-radius` (8px), `--panel-bevel` (`inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.7)` – dual machined edge: top highlight + bottom shadow), `--panel-glow` (`0 2px 6px rgba(0,0,0,0.5)`), `--panel-padding` (16px). All values are extracted verbatim from the Column 2 (C2) `.tactile-chassis` gold standard (3D machined surface).
- **Tier 2 – Atomic Primitive `.cyber-panel`:** `background: var(--panel-sheen), var(--panel-bg)`, `border: 1px solid var(--panel-border)`, `border-radius: var(--panel-radius)`, `box-shadow: var(--panel-bevel), var(--panel-glow)`, `transition: border-color 0.2s ease, background-color 0.2s ease`.
- **Tier 2 – Scoped Column Hooks:** `.col-conductor` (C0), `.col-sources` (C1), `.col-inspector` (C2, the gold standard), `.col-master` (C3). Optional per-zone overrides only; they inherit Tier 1 by default.

**Chassis Invariance Rules:**

1. Every major card container in C1, C2 and C3 MUST use `.cyber-panel`. Ad-hoc border, background, radius or shadow styling on cards is prohibited.
2. Components consume Tier 1 tokens only. Hardcoded hex, `rgba()` borders, radii or shadows for card chrome are drift.
3. Never apply `.cyber-panel` to full-height outer column gutters (`.col-left`, `.col-right`); this avoids drop-shadows along gutters.
4. Theme variables (`--panel-bg`, `--border`, `--accent`, `--text-main`) are never removed or renamed. Per-track color flows only through `--track-accent` and must not be overridden by chassis tokens.
5. Flex height and overflow constraints (e.g. `flex-1 min-h-0` on the Track Manager) are layout, not chassis, and are independent of this contract.
6. Any new vessel (card, rack, module) adopts `.cyber-panel` plus its column hook. Changes to the look of all panels are made in Tier 1 only.

**State Contract:** Interacting with any control on a track row (Mute, Solo, VOL, PAN) selects that track (`setSelectedTrackId`), so the C2 Inspector always reflects the track being edited. The remove (`×`) and dataset popover controls remain isolated from selection. Faders reset on double-click: Master Volume 80, Track VOL 80, Track PAN 0, EQ bands 0 dB, Reverb Decay 2.5 / Damp 6000 / Pre-delay 0 / Mix 30. C2 module badges reflect active mode (06 Stereo Field = pan mode, 07 Rhythm = `1/grid`, 08 Reverb = `ALG` or `CONV`).
**C1 / C3 Symmetry Spec:** `.col-left` and `.col-right` share identical outer gutters (`padding: var(--panel-padding)` = 16px), identical card gaps (`gap: 12px`) and `box-sizing: border-box`. Cards inside both columns use `--panel-padding` internally (`.section-box`, Track Manager `p-4`). Typography scale is shared: card titles `text-sm`/`h2` scale, labels and telemetry `text-xs` (no `text-[9px]`/`text-[10px]` in C1 telemetry). Section titles use Title Case (e.g. "Track Manager").

**Shared Mixer Fader Primitive (C1 + C3):** `.mixer-fader` (applied directly to Track VOL/PAN inputs) and `.mixer-fader-group input[type="range"]` (wrapping Master Spatial sliders) share one subdued style: 4px recessed `var(--bg-color)` track with a faint `rgba(255,255,255,0.06)` border and a 12px beveled round thumb colored by `--fader-accent` (track color in C1, `var(--text-muted)` in C3). C2 module faders remain the bright gold standard. Double-click reset behavior is unchanged.

**Machined Track Card:** `.track-card` sits on the `var(--panel-bg)` base (same mid-dark tone as C2 modules) with a gradient `rgba(255,255,255,0.07) 0px → 0.02 28px → 0.01 100%`, so the recessed `var(--bg-color)` fader troughs read as dark grooves. Its `box-shadow` is exactly: top bevel `inset 0 1px 0 rgba(255,255,255,0.12)`, bottom depth `inset 0 -1px 0 rgba(0,0,0,0.6)`, drop shadow `0 1px 3px rgba(0,0,0,0.4)`. The selected state keeps the `--track-accent` border, tint and glow.

**Export Buttons (C3.4):** Audio and MIDI export triggers use `.export-trigger`, the same 3D machined treatment as C2 `.tactile-chassis`: `var(--panel-radius)`, metallic sheen gradient over `var(--panel-bg)`, dual inset bevel (`inset 0 1px 0 rgba(255,255,255,0.12)` / `inset 0 -1px 0 rgba(0,0,0,0.6)`) plus drop shadow `0 2px 6px rgba(0,0,0,0.5)`, `var(--border)` edge, and a hover identical to `.tactile-chassis:hover` (`border-color: rgba(255,255,255,0.22)`, background `linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(0,0,0,0.2) 100%), var(--panel-bg)`). Transition: `border-color 0.2s, background 0.2s, transform 0.1s`. Pressed state is `inset 0 1px 3px rgba(0,0,0,0.6), inset 0 -1px 0 rgba(255,255,255,0.04)` with `scale(0.98)`.

**Universal Tactile Hover:** `.track-card:hover` and `.tactile-chassis:hover` share `border-color: rgba(255,255,255,0.22)`. Background lift differs per surface: `.track-card:hover` uses `linear-gradient(180deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.05) 28px, rgba(255,255,255,0.02) 100%), var(--panel-bg)`; `.tactile-chassis:hover` and `.export-trigger:hover` use the 0.09 → 0.2 sheen above. Inline selected-state border/background on `.track-card` still wins over these rules.



## Implementation Bindings

- **Active CSS file:** `styles/main.css` (repo root, i.e. `c:\Users\Test\Documents\AstroSonic\styles\main.css`). Imported by `src/main.jsx` (`import '../styles/main.css';`) and linked in `index.html` (`/styles/main.css`). There are no CSS files under `src/`.
- **Slot titles:** `MODULE_REGISTRY.sculpt`, `.delay` (and the other modules) in `src/constants/moduleRegistry.js`. Hard-coded titles are forbidden.
- **`INITIAL_BOOT_STATE`** (`src/store/useAppStore.js`): canonical fresh-session manifest — BPM 110, 4 Bars, scale `dDorian` (D Dorian), Master Volume 80, Overdrive default (`silicon`, Drive 15%, Tone 800, Warmth 5, Mix 50), EQ topology `api` (displayed `AMER`). `createTrack` overdrive default Drive is 15. Persisted sessions (`astrosonic-session`) still override on rehydrate.
- **Ratified CSS tokens (unchanged):** `--panel-bg`, `--border`, `--accent`, `--text-main`, `--text-muted`, plus Tier 1 chassis tokens. The ribbon and `.post-fx-badge` consume only these tokens.
- **Phrase Waveform playhead:** `drawWaveform` in `src/ui/spectral-visualizer.js` derives `duration = phraseDurationSec || barDuration * totalBars || 4` and calls `_drawPlayhead(ctx, x, h)` on every animation frame while `synth.isPlaying` (independent of the cached peak layer): 2px `#ffffff` line with `shadowColor = accentColor`, `shadowBlur = 4`.
- **Metric bar math:** `computeMetricBar` / `selectMetricBar` / `selectPhraseSecondsLabel` / `selectBufferSamples` in `src/store/useAppStore.js` are the only place phrase seconds (`(60 / bpm) * 4 * totalBars`) and buffer samples (`round(44100 * seconds)`) are derived.


## Single-Drawer Accordion & Asymmetric Auto-Open (Column 2)

- **Single-Drawer Accordion:** Every Column 2 module (`ModuleStrip` modules 01-04, `CosmicReverbCard`, Module 05 EQ) shares one `activePopover` id in `MappingDeck.jsx`. Only one drawer is open at a time; opening one closes any other.
- **Asymmetric Auto-Open Jewel LED:** Turning a Jewel LED **ON** (click, Enter or Space) calls `setActivePopover(id)` (Reverb: `onOpen()` prop; EQ: `setActivePopover('eq')`) and then toggles the module. Turning it **OFF** only toggles enabled state and never touches `activePopover`, so the drawer stays open for instant A/B bypass listening.
- **Reverb drawer geometry:** Reverb sits in Column 2 of `.mapping-grid`. ALG: `left: 0; right: 0; width: 100%`. CONV: `right: 0; left: auto; width: calc(200% + 15px)` (grows left, never into Column 3), with `box-sizing: border-box; max-width: calc(200% + 15px); z-index: 50`.
- **Compact engine toggle:** `.engine-toggle-group` `margin-bottom: 6px`; `.engine-toggle-btn` `padding: 4px 8px; font-size: 10px; height: 24px`.
- **CONV body:** 2-column internal grid (`grid grid-cols-2 gap-3 pt-1`). Left: preset select + `ConvolutionLoader`. Right: IR waveform canvas (`h-14`), Pre-Delay, Mix. Keeps CONV height near ALG (~270px) with no scrollbars.



## Celestial Data Ingestion Subsystem (Sprint 1: engine + store, no UI yet)

- **Parser (src/dsp/dataset-intake.js):** zero-dependency. CSV/TSV/TXT (skips `#` and `//` lines; header sniffing for time `time|bjd|hjd|mjd|epoch|date` and value `pdcsap_flux|sap_flux|flux|mag|magnitude|intensity|strain`; headerless = col 0 time, col 1 value, or single value column) and binary FITS via `DataView` (2880-byte blocks, Primary HDU 1D/2D with BITPIX 8/16/32/-32/-64, BINTABLE `TIME` + `PDCSAP_FLUX`/`SAP_FLUX`/`FLUX`). `cleanData(raw, options)`: NaN linear interpolation, 3-sigma clipping (block median + leave-one-out rolling sigma) with re-interpolation, optional polar inversion (`1 - x`), resample to 2048 points, normalise to [0, 1]. Returns `{ points, originalCount, outlierCount, detectedFormat, primaryColumn, timeColumn, dynamicRange }`. Entry points: `parseDatasetBuffer`, `ingestDatasetFile`, `createCustomDatasetId` (`custom_` prefix).
- **Vault (src/store/customDatasetDb.js):** IndexedDB `AstroSonicVault` v1, store `custom_datasets` (keyPath `id`); `saveCustomDataset`, `getCustomDataset`, `listCustomDatasets`, `deleteCustomDataset`. Float32Array payloads never touch sessionStorage.
- **Store (useAppStore.js):** `customDatasets` metadata slice `{ id, title, desc, category: 'Custom Ingests', points, format, dateAdded }` (persisted as metadata only), actions `registerCustomDataset` / `removeCustomDataset` (also deletes the vault record and re-points affected tracks to `pulsar-vela`). `merge` and `onRehydrateStorage` reset dangling `custom_` dataTypes whose metadata / vault record is gone.
- **Hydration:** `hydrateCustomDatasets()` reads `listCustomDatasets()` from the vault into `customDatasets`; runs at store boot and whenever the Observatory modal mounts. Induction awaits `saveCustomDataset`, registers metadata, assigns the active track's `dataType`, clears `searchQuery`, and switches to ARCHIVE CATALOG.
- **Catalog bridge (src/constants/datasetCatalog.js):** `combineDatasetGroups(staticGroups, customDatasets)` appends a `Custom Ingests` group; `useDatasetCatalog(staticGroups)` is the reactive selector; `findDatasetItem` helper.
- **Synth (synth-engine.js):** `generateTrackBuffer` hydrates `st.customSamples` from the vault for `custom_*` types; `_renderTrackPCM` has a `custom_` branch (samples stretched across the loop, `freq = tonic * oct * 2^((s-0.5)*pitchDepth*2)`) and a terminal 55 Hz sub-sine drone fallback.
- **Visualizer:** title lookup checks static catalog, then `customDatasets`, before the legacy default.


### Sprint 3: Pre-Induction Conditioning Bench

- **Shared utility (src/dsp/conditioning.js):** `applyConditioning(rawPoints, recipe)` = least-squares detrend (re-centred on 0.5) -> moving-average smoothing (window 1/3/7/15) -> contrast around the median (`0.5 + (s - median) * factor`, 1x..8x, clamped to [0,1]). `conditionedValueToHz(v, recipe)` = register base (`sub` 40 / `baritone` 110 / `high` 300 Hz) `* 2^(2v)`, then quantize (`continuous`, `chromatic` 12-TET about A440, `pentatonic` minor degrees 0/3/5/7/10 from the register root).
- **Parity:** `renderPreviewLoop(data, timbre, sampleRate, recipe)` / `ScratchpadSynth.playPreview(samples, { timbre, recipe })` and Track 1's `custom_` branch in `_renderTrackPCM` (`baseFreq = conditionedValueToHz(s, st.customRecipe)`) share that one function. `generateTrackBuffer` hydrates `st.customRecipe = rec.metadata?.recipe || { register: 'sub', quantize: 'continuous' }`. Pitch mapping (`pitchDepth`, register octave) modulates on top of `baseFreq`; when off or bypassed, `baseFreq` plays untouched.
- **Ingest Lab:** `rawPoints` cached from intake; `conditionedPoints` memoised from `[rawPoints, detrend, smoothing, contrast]`. Stage 3 adds a 2-column conditioning grid; Stage 4 is sticky with a dual-trace canvas (dashed 0.35-alpha raw `Path2D` + solid accent conditioned `Path2D`) and an `Audition: (A) Raw Physics | (B) Mastered` switch. Induction stores the conditioned `Float32Array` with `metadata.recipe = { detrend, smoothing, contrast, register, quantize }` (the vault persists metadata verbatim).

### Sprint 2: Ingest Lab UI + Audition Scratchpad

- **Scratchpad (src/dsp/scratchpad-synth.js):** `ScratchpadSynth` singleton with its own lazily-created `AudioContext` and an isolated `previewGainNode` wired straight to that context's `destination` (never `masterSumNode` / `masterGainNode` / analyser). `playPreview(float32Array, timbre = 'sine' | 'bell' | 'click')` renders a 4 s looping `AudioBufferSourceNode` (data value -> pitch), `stopPreview()` ramps gain to 0 over 15 ms, `getCurrentPhase()` returns 0..1 loop phase for the canvas playhead.
- **Ingest Lab (src/components/Modal/IngestLabView.jsx):** 5-stage desk: (1) dropzone + demo Kepler CSV, (2) viability readout (`[ VIABLE ]` / `[ HIGH NOISE ]` when 3σ outliers > 5%), (3) 3σ clipping / polar inversion toggles + 1024/2048/4096 resolution, (4) audition canvas (1px curve, rAF playhead) + timbre select, (5) title / notes + `[ INDUCT TO OBSERVATORY ]` (vault save -> `registerCustomDataset` -> stop audio -> back to Archive tab).
- **Modal (ObservatoryModal.jsx):** header tabs `[ ARCHIVE CATALOG ]` | `[ 🧪 INGEST LAB ]`; `stopPreview()` on tab switch, close and unmount. Catalog uses `useDatasetCatalog(STATIC_DATASET_GROUPS)`; the `Custom Ingests` group shows a `CUSTOM` badge and `[ ✕ ]` delete.
- **Catalog (DatasetLibrary.jsx):** `STATIC_DATASET_GROUPS` is the immutable built-in list; `DATASET_GROUPS` is a live array kept in sync with `customDatasets` through `combineDatasetGroups` (store subscription), so the locked TrackManager dataset popover lists `Custom Ingests` with no changes.

