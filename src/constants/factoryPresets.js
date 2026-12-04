// Factory Global Console Presets: 24 normalized session snapshots (transport, master bus, tracks).
// Track entries are merged over a fresh createTrack() base by useAppStore.applyGlobalPreset.
// Slot 01 (01-andromeda-saxophone) is the OnLoad default; every preset stays selectable in the C0 PRESET dropdown.
import { SESSION_PRESETS_A } from './presetLibrary/sessionsA.js';
import { SESSION_PRESETS_B } from './presetLibrary/sessionsB.js';
import { SESSION_PRESETS_C } from './presetLibrary/sessionsC.js';

export const GLOBAL_USER_PRESETS_KEY = 'astrosonic_global_user_presets';
export const DEFAULT_GLOBAL_PRESET_KEY = '01-andromeda-saxophone';

const ORDERED = {
  ...SESSION_PRESETS_A,
  ...SESSION_PRESETS_B,
  ...SESSION_PRESETS_C,
};

export const FACTORY_GLOBAL_PRESETS = ORDERED;
