# AstroSonic Module Blueprint & DSP Parameter Manifest
**Version:** 1.0.0  
**Scope:** Column 2 Insert Rack (Modules 01–08 + Data Timeline Scale S3; Sculpt module retired)  
**Status:** Canonical Ground Truth

---

## 1. Physical Anatomy & Coordinate Slot Map

All rack modules conform to a uniform 74px 2-tier milled faceplate with an anchored modeless popover. When referencing layout coordinates, developers and PMs must use these exact Slot IDs:

```
┌────────────────────────────────────────────────────────────────────────┐
│ [Z1.1: LED]  [Z1.2: IDX]  [Z1.3: TITLE]               [Z1.4: TOOLTIP]  │  <-- TIER 1: Identity & Power (28px)
├────────────────────────────────────────────────────────────────────────┤
│ [Z2.1: TELEMETRY STREAM]                 [Z2.2: BADGE]  [Z2.3: CHEVRON]│  <-- TIER 2: Live State (26px)
└────────────────────────────────────────────────────────────────────────┘
  │
  ▼ [Z3: POPOVER BAY (Anchored Modeless Overlay: top calc(100% + 4px))]
  ┌──────────────────────────────────────────────────────────────────────┐
  │ [Z3.1: HEADER BAR (Title, Secondary Modes, Close)]                   │
  │ [Z3.2: PRIMARY CONTROL BAY (Faders, Sliders, Dropdowns)]             │
  │ [Z3.3: SECONDARY / SPECIALIZED BAY (Visualizer / File Drop / Curves)] │
  └──────────────────────────────────────────────────────────────────────┘
```

### Slot Definitions
- **Slot Z1.1 (Power Zone):** Leftmost 54px hit box (`flex: 0 0 54px`). Houses the 14px circular `JewelLED`. Isolated via `e.stopPropagation()`. Toggles `module.enabled`.
- **Slot Z1.2 (Module Index):** Monospace uppercase index (`01`–`08`, `S1`–`S3`). Fixed color: `text-slate-500`.
- **Slot Z1.3 (Device Title):** 13px bold monospace/sans title (`param-title`). Invariant across skins. **Immutable binding:** the string is read from `MODULE_REGISTRY[key].title` in `src/constants/moduleRegistry.js`; hard-coded titles are forbidden.
- **Slot Z1.4 (Telemetry Tooltip):** Standard `<Tooltip />` anchor explaining physical sound-design utility. The bubble is rendered through a React portal into `document.body` (`position: fixed`, `.tooltip-floating`, `z-index: 10000`) so faceplate `overflow: hidden` and neighboring module stacking contexts can never clip or cover it. Do not render tooltip text inside the faceplate DOM.
- **Slot Z2.1 (Live Telemetry Stream):** Monospace readout array. Parameter values dynamically highlight in `--track-accent` when active or deviating from default.
- **Slot Z2.2 (Engine / Mode Badge):** Dynamic monospace badge indicating topology, algorithm, or grid subdivision (`API`, `ALG`, `1/16`).
- **Slot Z2.3 (State Chevron):** Expansion indicator (`▼` / `▲`).
- **Slot Z3.1–Z3.3 (Popover Bay):** Modeless `.tactile-popover` surface elevated to `#242c3c` -> `#171d29` gradient.
- **Bay Z3.1 (Mode Dropdown Bar) — immutable standard:** Modules with `hasMode: true` in the registry that use a single mode select (**02 Dynamics, 03 Filter, 04 Overdrive, 05 5-Band EQ, 06 Stereo Field, 07 Rhythm**) place it as the first child of the popover using the shared markup `<div className="mode-dropdown-bar"><span className="mode-dropdown-label">Mode</span><select>…</select></div>`. Styling lives only in `.mode-dropdown-bar` (`styles/main.css`). Module-specific label text or inline margins are not allowed. **Module 08 Reverb** replaces the engine select with `Primitive.EngineToggle` as the first child of the popover (`alg` = ALGORITHMIC, `conv` = CONVOLUTION). Its Algorithmic preset (10 algorithms from `src/constants/reverbPresets.js`, DSP topology applied by `src/dsp/reverb-engine.js`) and Convolution preset dropdowns use the canonical `.mode-dropdown-bar` (label `PRESET`).
- **Dynamic Double-Wide Popover (Module 08 Reverb):** When `reverb.mode === 'conv'`, the popover (`.reverb-popover.reverb-popover-wide`) expands across both `.mapping-grid` columns with `width: calc(200% + 14px)` (two columns plus the column gap), anchored `right: 0` / `left: auto` because the module occupies the right column, so it grows leftwards. In `alg` mode it reverts to the standard single-column width (`left: 0; right: 0`). The wide layout hosts the `ConvolutionLoader`: a large dashed drop-zone (min-height 84px, 2px dashed accent border, drag-over highlight, IR name in 13px bold accent) above a 4-cell telemetry row (`LENGTH`, `CHANNELS`, `RATE`, `PEAK` read from the decoded `IREngine.activeIRBuffer`) in high-contrast `--text-main` monospace. The DSP treats `'conv'` as an alias of legacy `'ir'`, and legacy `'freeverb'` as `'alg'`.

### Canonical Module Registry
`src/constants/moduleRegistry.js` exports a frozen `MODULE_REGISTRY` that is the single source of truth for the 8 module names (`id`, `title`, `key`, `hasMode`):
`01 Pitch` · `02 Dynamics` · `03 Filter` · `04 Overdrive` · `05 5-Band EQ` · `06 Stereo Field` · `07 Rhythm` · `08 Reverb`. The BOM names in Section 2 are legacy descriptions; the registry titles take precedence on faceplates.

### Convolution IR Loader
The IR `.wav` loader (recovered from Baseline v0.51 `drawer-controls.js` / `ir-engine.js`) is isolated in `src/components/Deck/Reverb/ConvolutionLoader.jsx`. It validates the `.wav` extension, decodes via `IREngine.loadCustomWav`, and reports the clean file name to `CosmicReverbCard` through `onLoaded`. The loader, the card and the render hook all share one `IREngine` singleton (`getSharedIREngine()`); every upload or factory preset stamps `reverb.irRev` on the track so the audio regenerates, and the card canvas draws the real IR buffer via `IREngine.drawIRWaveform`.

---

## 2. The 8-Insert Module BOM (Bill of Materials)

| ID | Module Name | DSP Store Key | Slot Z2.1 Telemetry | Slot Z2.2 Badge | Bay Z3.2 / Z3.3 Controls | Circuit Topologies / Modes |
|:---|:---|:---|:---|:---|:---|:---|
| **01** | Pitch Quantizer | `pitch` | `Depth: %` \| `Oct: ±N` \| `Snap: %` | Scale / Root | Depth, Octave Register, Scale Snap, Glide | Chromatic, Major, Minor, Dorian, Pentatonic |
| **02** | VCA Velocity | `velocity` | `Mode: STR` \| `Mod: %` \| `Floor: %` | Mode Code | Mode Select, Mod Depth, Base Floor, Drive Curve, Smoothing | Linear, Exponential, S-Curve, Inverse |
| **03** | Resonant Filter | `filter` | `Mode: STR` \| `Cutoff: N Hz` \| `Q: N.N` | Slope / Type | Mode Select, Cutoff, Resonance | Lowpass 24dB, Highpass 12dB, Bandpass, Notch |
| **04** | Analog Overdrive | `overdrive` | `Drive: %` \| `Tone: N Hz` \| `Warmth: %` \| `Mix: %` | Circuit Topology (`TWED` / `OCTL` / `FUZZ`) | Mode Select (Bay Z3.1), Drive Amount, Mid Focus, Harmonic Warmth, Dry/Wet Mix | Tweed (default), Octal, Fuzz |
| **05** | 5-Band Console EQ | `eq` | `60: ±dB` `250: ±dB` `1K: ±dB` `4K: ±dB` `12K: ±dB` | Topology Code | 5 Vertical Recessed Faders (-12 to +12 dB) with 0dB Detents | American 560 (API), Bax Active Broad, Pulse Mid-Passive (Pultec) |
| **06** | Stereo Panner | `pan` | `Mode: STR` \| `Mod: %` \| `Offset: ±%` | Trajectory Code | Trajectory Mode Select, Mod Depth, Center Offset | Linear, Circular, Ping-Pong, Chaos |
| **07** | Arp / Density | `density` | `Grid: 1/N` \| `Gate: %` \| `Thresh: %` | Grid Value | Base Grid Select, Mod Depth, Gate Length, Activity Threshold | Straight (1/4, 1/8, 1/16), Triplet, Dotted |
| **08** | Cosmic Reverb | `reverb` | `Mode: STR` \| `Decay: N.Ns` \| `Mix: %` | Engine Code | Mode Toggle (ALG/CONV), Preset Dropdown, Decay, Damping, Mix, IR Drop, Waveform Canvas | Algorithmic (ALG), Convolution (CONV) |

### 2.0 Overdrive Topology Manifest (Module 04)

`src/constants/overdrivePresets.js` is the single source of truth for overdrive topologies (`OVERDRIVE_MODES`, `DEFAULT_OVERDRIVE_MODE = 'tube'`, `resolveOverdriveMode()`), plus the shared waveshaping math (`overdriveTransfer`, `OVERDRIVE_INPUT_TRIM`, `OVERDRIVE_SAG`). `MappingDeck.jsx` builds the Bay Z3.1 `.mode-dropdown-bar` from `OVERDRIVE_MODES` and binds Slot Z2.2 to the active `badge`. The mode is stored per track at `mappingModules.overdrive.mode` and passed to the DSP as `config.overdriveMode` (`src/dsp/overdrive-engine.js`).

| Mode | Badge | Post-LPF | Pre-boost | Asymmetry | Clean blend | Character |
|:---|:---|:---|:---|:---|:---|:---|
| Tweed (default) | `TWED` | 9 kHz | +4.5 dB @ 2.2 kHz (95 Hz HPF) | 0.42 | 0% | Single-ended bark: strong asymmetric 2nd-harmonic waveshaping |
| Octal | `OCTL` | 3.2 kHz (2-pole) | +5.0 dB @ 250 Hz | 0.06 | 0% | Dark, woody bloom: creamy symmetric saturation, steep top-end roll-off |
| Fuzz | `FUZZ` | 4.2 kHz | +4.0 dB @ 1.4 kHz | 0.22 | 0% | Gated octave fold: hard-knee wavefolding with gated bias and bite |

The Post-LPF is applied as `min(legacy tone-tracked cutoff, mode.cutoffHz)` in the offline PCM path. The live strip mirrors the same voicing with `preHpf` (highpass), `midFocusEq` (peaking, swept 300–2500 Hz by Mid Focus) and `postLpf` (lowpass) around `driveNode`; all three go neutral when 06 OVERDRIVE is disabled or DRY/WET is 0%.

### 2.1 Reverb Preset Manifest (Module 08 Canonical Factory Library)

`src/constants/reverbPresets.js` is the single source of truth for every factory preset. `CosmicReverbCard.jsx` builds its dropdowns from `ALG_PRESETS` / `CONV_PRESETS`, and `reverb-engine.js` / `ir-engine.js` resolve preset IDs against the same manifest. Legacy track keys are remapped via `LEGACY_REVERB_MAP`.

**Algorithmic (ALG) — 10 presets** (`ALG_PRESETS`)

| # | ID | Display Name | `sizeScale` | `decayMul` | `dampMul` | `preDelayMs` | `width` | `gain` | `apCount` | `apGain` | `isGated` |
|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| 1 | `intimate_studio` | Intimate Studio Room | 0.6 | 0.7 | 0.8 | 8 | 0.6 | 1.1 | 4 | 0.5 | — |
| 2 | `vintage_plate` | Vintage 140 Plate | 0.85 | 0.85 | 0.3 | 12 | 0.8 | 1.0 | 4 | 0.6 | — |
| 3 | `spring_tank` | Spring Tank Reverb | 0.5 | 0.9 | 0.9 | 4 | 0.4 | 1.15 | 4 | 0.7 | — |
| 4 | `concert_hall` | Concert Hall | 1.0 | 1.0 | 0.5 | 20 | 0.9 | 1.0 | 4 | 0.5 | — |
| 5 | `cathedral` | Stone Cathedral | 1.4 | 1.3 | 0.4 | 32 | 1.0 | 0.95 | 4 | 0.55 | — |
| 6 | `gated_space` | Gated Spatial Chamber | 0.75 | 1.1 | 0.25 | 10 | 0.85 | 1.2 | 4 | 0.6 | `true` |
| 7 | `deep_abyss` | Deep Sub-Trench Abyss | 1.8 | 1.6 | 0.7 | 45 | 1.0 | 0.9 | 4 | 0.5 | — |
| 8 | `metallic_resonator` | Metallic Resonator | 0.4 | 1.4 | 0.08 | 2 | 0.5 | 1.25 | 4 | 0.8 | — |
| 9 | `diffuse_nebula` | Diffuse Nebula Cloud | 1.3 | 1.2 | 0.6 | 28 | 1.0 | 0.95 | 4 | 0.65 | — |
| 10 | `infinite_void` | Infinite Cosmic Void | 2.2 | 2.0 | 0.2 | 60 | 1.0 | 0.85 | 4 | 0.5 | — |

**Convolution (CONV) — 5 factory impulse models** (`CONV_PRESETS`, synthesized by `IREngine.loadBuiltinPreset`)

| # | ID | Display Name | `duration` (s) |
|:---|:---|:---|:---|
| 1 | `deep_space` | Deep Space Void (4.8s) | 4.8 |
| 2 | `observatory` | Observatory Dome (2.4s) | 2.4 |
| 3 | `nebula` | Nebular Dispersion (6.2s) | 6.2 |
| 4 | `subsurface` | Sub-Surface Ocean (3.1s) | 3.1 |
| 5 | `metallic` | Metallic Chassis (1.1s) | 1.1 |

**Legacy key remap (`LEGACY_REVERB_MAP`):** `station` → `intimate_studio`, `cavern` → `cathedral`, `void` → `infinite_void`, `shimmer` → `diffuse_nebula`. Unknown algorithmic keys fall back to `intimate_studio`; unknown convolution keys fall back to `deep_space`.

**Engine constants (not in manifest):** the stereo comb/allpass offset is fixed at 23 samples (`STEREO_SPREAD`), and the default decay/damping are 2.0 s / 6000 Hz (`DEFAULT_DECAY_SEC` / `DEFAULT_DAMP_HZ`). The factory IR damping is fixed at 3000 Hz (`FACTORY_DAMP_HZ`).

---

## 3. Section 2: Data Sculpting BOM

> **RETIRED:** the Sculpt module (formerly `S1` Slew Limiting and `S2` Curve Invert, store key `sculpt`, `sculptSlew` / `sculptInvert` flags) has been removed. The `sculpt` store slice no longer exists, no `MODULE_REGISTRY.sculpt` entry exists, and the Sculpt Bite/VCA stage is not in the signal chain. `eqHigh` feeds `dynComp` directly.

| ID | Module Name | DSP Store Key | Slot Z2.1 Telemetry | Primary Control Behavior |
|:---|:---|:---|:---|:---|
| **S3** | Timeline Scale | `totalBars` | `Duration: N.N s` | Inline dropdown fader selecting loop bar duration (1/2 Bar to 16 Bars) |

---

## 4. Shared Primitive Taxonomy

To prevent code duplication, controls are standardized into named primitives:
- `Primitive.JewelLED`: 14px illuminated round indicator with inset metallic bezel. Dual state (`.on` / `.off`), isolated click handler.
- `Primitive.ModeDropdown`: Recessed monospace `<select>` styled with `--border` and `--panel-bg`.
- `Primitive.SliderRow`: Horizontal parameter strip (`label`, numerical value, range slider).
- `Primitive.TactileFader`: Vertical fader track with center 0 dB detent tick line (`.fader-zero-detent`).
- `Primitive.CyberBadge`: Monospace micro-badge used for mode tags and telemetry readouts.
- `Primitive.EngineToggle`: Segmented A/B tactile rocker (`.engine-toggle-group` > `.engine-toggle-btn`, active segment gets `.active`) for dual-engine modules in Bay Z3.1. Full-width, recessed `rgba(0,0,0,0.45)` track with 2px padding/gap, monospace 0.72rem bold labels, muted idle text, raised `rgba(255,255,255,0.1)` active segment with a 1px light border and drop shadow. Used by Module 08 Reverb ("ALGORITHMIC" vs "CONVOLUTION"); buttons carry `aria-pressed`. Styling lives only in `styles/main.css`.

---

## 5. Token & Color Contract

- **Track Binding:** All modules dynamically inherit `--track-accent` and `--track-module-border` from the selected track in Column 1.
- **Surface Invariance:** Resting faceplate bodies remain dark (`--panel-bg`). Track colors apply strictly to:
  1. The 3px left bezel stripe (`borderLeft: 3px solid var(--track-accent)`).
  2. The outer perimeter border (`border: 1px solid var(--track-module-border)`).
  3. The illuminated core of `Primitive.JewelLED` when active.
  4. Active telemetry values in Slot Z2.1.
- **Popover Isolation:** Circuit skins and elevated gradients apply strictly inside `.tactile-popover`.

