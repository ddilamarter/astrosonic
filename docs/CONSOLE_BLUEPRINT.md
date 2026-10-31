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
  - **C2.2.1-C2.2.10 (ratified 10-module inventory, physical rack order):** 01 Sculpting (Slew Limiting + Invert Curve, consolidated; power = `sculpt.slewEnabled || sculpt.invert`; store keys `slewEnabled`, `slewAttack` 0-2000ms default 100, `slewDecay` 0-4000ms default 500, `invert` unchanged), Pitch, Dynamics, **Reverb** (Slot 03 POST-FX aux; its popover has `min-height: 290px`, flex column, 12px gap, 64px IR canvas), Filter, Overdrive, 5-Band EQ, **08 Delay**, Stereo Field, Rhythm. Per-module detail is governed by MODULE_BLUEPRINT.md.
  - **Module 08 Delay:** per-track `mappingModules.delay = { enabled: false, time: '1/8', feedback: 30, mix: 0 }`. Time divisions `1/16` (0.25 beat), `1/8` (0.5), `1/8D` (0.75), `1/4` (1.0), `1/2` (2.0) at the current BPM; Feedback 0-85% (clamped to 0.85 in the DSP); Mix 0-100%. Rendered in `_renderTrackPCM` on the mono buffer immediately after Overdrive and before Stereo Pan, using cyclic indexing `(i - delaySamples + N) % N` so echoes wrap seamlessly across the metric loop boundary, then re-normalised to a 0.8 peak. Because it lives in the per-track PCM, playback and WAV export are identical (WYSIWYG). `'delay'` is in `REGEN_MODULES` (`src/hooks/useSynthEngine.js`). Persisted sessions lacking `delay` are migrated by the store `merge` on rehydrate.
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
