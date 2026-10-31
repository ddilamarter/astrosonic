# AstroSonic Console Master Blueprint
**Status:** Canonical Repository Ground Truth
**Version:** 1.0 (4-Zone Hardware Console Hierarchy)

## Physical Zone Architecture

### ZONE C0: Global Conductor & Persistent Transport (Top Header Bar)
- **C0.1 Brand Hub:** Logo, version telemetry, Ableton Link status.
- **C0.2 Transport Cluster:** Play/Stop button (spacebar bound), RUNNING status indicator.
- **C0.3 Conductor Tempo:** BPM input (40–240), Tap Tempo button.
- **C0.4 Harmonic Law:** Root Key & Scale Mode selector.
- **C0.5 Metric Loop Selector:** Phrase length dropdown (1 Bar, 2 Bars, 4 Bars, 8 Bars) with live calculated seconds readout.
- **C0.6 Master Output:** Master Volume slider (0–100%) with percentage readout.
- **C0.7 System Utilities:** Settings modal trigger, user avatar.

### ZONE C1: Sources & Multi-Track Manager (Column 1 // 390px)
- **C1.1 Observatory & Dataset Card:** Dataset library selector, cosmic observatory launcher.
- **C1.2 Channel Strip Deck:** Multi-track mixer strips (C1.2.1 .. C1.2.N).
  - Handles: Top selection handle (h-3), Volume/Pan sliders with double-click reset, Mute/Solo buttons, dataset chip portaled popover.

### ZONE C2: Channel Inspector & Insert Bay (Column 2 // Center Fluid)
- **C2.1 Visualizer Deck:** Real-time audio-visual monitor deck with Mix/Track source toggle.
- **C2.2 Insert Racks:**
  - **C2.2.1–C2.2.8:** The 8 Insert Modules (governed by MODULE_BLUEPRINT.md).
  - **C2.2.9 (S1):** Slew Limiting.
  - **C2.2.10 (S2):** Invert Curve.
  - **C2.2.11 (S3):** Timeline Scale (Metric Bar Length mirror).

### ZONE C3: Master Bus Center Section (Column 3 // 385px)
- **C3.1:** [RESERVED / VACATED: Musical Sync migrated to C0 Conductor Hub].
- **C3.2 Master Spatial Field:** Stereo Width (0–200%), Mono Bass Fold (<120Hz).
- **C3.3 Master Dynamics:** Master bus limiter, headroom telemetry.
- **C3.4 Delivery & Export:** Type 1 Multi-track MIDI export, 32-bit floating-point WAV bounce.

### Styling & State Contract

**2-Tier CSS Token Manifest** (defined in `styles/main.css`):

- **Tier 1 – Global Chassis Tokens (`:root`):** `--panel-border` (= `var(--border)`), `--panel-sheen` (`linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(0,0,0,0.25) 100%)`), `--panel-radius` (8px), `--panel-bevel` (`inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.7)` – dual machined edge: top highlight + bottom shadow), `--panel-glow` (`0 2px 6px rgba(0,0,0,0.5)`), `--panel-padding` (16px). All values are extracted verbatim from the Column 2 (C2) `.tactile-chassis` gold standard (3D machined surface).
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

**Machined Track Card:** `.track-card` sits on the `var(--panel-bg)` base (same mid-dark tone as C2 modules) with a gradient `rgba(255,255,255,0.07) 0px → 0.02 28px → 0.01 100%`, so the recessed `var(--bg-color)` fader troughs read as dark grooves. It gets a surface gradient plus `inset 0 1px 0 rgba(255,255,255,0.06)` top bevel and `inset 0 -1px 0 rgba(0,0,0,0.4)` bottom depth. The selected state keeps the `--track-accent` border, tint and glow.

**Export Buttons (C3.4):** Audio and MIDI export triggers use `.export-trigger`, the same 3D machined treatment as C2 `.tactile-chassis`: `var(--panel-radius)`, metallic sheen gradient over `var(--panel-bg)`, dual inset bevel (`inset 0 1px 0 rgba(255,255,255,0.12)` / `inset 0 -1px 0 rgba(0,0,0,0.6)`), `var(--border)` edge, and the universal hover (`border-color: rgba(255,255,255,0.22)` plus sheen lift). Pressed state is an inset shadow with `scale(0.98)`.



## Implementation Bindings

- **Active CSS file:** `styles/main.css` (repo root, i.e. `c:\Users\Test\Documents\AstroSonic\styles\main.css`). Imported by `src/main.jsx` (`import '../styles/main.css';`) and linked in `index.html` (`/styles/main.css`). There are no CSS files under `src/`.
- **Slot titles (S1–S3):** `MODULE_REGISTRY.slew`, `.invert`, `.timestretch` in `src/constants/moduleRegistry.js` (titles: Slew Limiting, Invert Curve, Timeline Scale). Hard-coded titles are forbidden.
- **Metric bar math:** `computeMetricBar` / `selectMetricBar` / `selectPhraseSecondsLabel` / `selectBufferSamples` in `src/store/useAppStore.js` are the only place phrase seconds (`(60 / bpm) * 4 * totalBars`) and buffer samples (`round(44100 * seconds)`) are derived.
