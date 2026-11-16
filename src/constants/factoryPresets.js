// Factory Global Console Presets: 24 curated multi-track snapshots (transport, master bus, tracks).
// Track entries are merged over a fresh createTrack() base by useAppStore.applyGlobalPreset.
// Slot 01 (01-celestial-bird) is the OnLoad default; every preset stays selectable in the C0 PRESET dropdown.
import { GROUP_A_PRESETS } from './presetLibrary/groupA.js';
import { GROUP_B_PRESETS } from './presetLibrary/groupB.js';
import { FLAGSHIP_PRESET } from './presetLibrary/flagship.js';
import { GROUP_C_PRESETS } from './presetLibrary/groupC.js';
import { GROUP_C2_PRESETS } from './presetLibrary/groupC2.js';
import { GROUP_D_PRESETS } from './presetLibrary/groupD.js';
import { GROUP_D2_PRESETS } from './presetLibrary/groupD2.js';

export const GLOBAL_USER_PRESETS_KEY = 'astrosonic_global_user_presets';
export const DEFAULT_GLOBAL_PRESET_KEY = '01-celestial-bird';

const ORDERED = {
  ...GROUP_A_PRESETS,
  ...GROUP_B_PRESETS,
  '09-interstellar-ensemble': FLAGSHIP_PRESET,
  ...GROUP_C_PRESETS,
  ...GROUP_C2_PRESETS,
  ...GROUP_D_PRESETS,
  ...GROUP_D2_PRESETS,
};

export const FACTORY_GLOBAL_PRESETS = ORDERED;

