// Factory Global Console Presets: 26 session snapshots converted from "12-7 preset candidates" .astrosonic files.
// Each entry mirrors the session shape (globalTransport, masterBus {spatial, masterLimiterMode, eq, console}, tracks, selectedTrackId, visualizerSource).
// Track entries are merged over a fresh createTrack() base by useAppStore.applyGlobalPreset.
// Slot 01 (01-battlefield-crackle) is the OnLoad default; every preset stays selectable in the C0 PRESET dropdown.
import { SESSION_PRESETS_A } from './presetLibrary/sessionsA.js';
import { SESSION_PRESETS_B } from './presetLibrary/sessionsB.js';
import { SESSION_PRESETS_C } from './presetLibrary/sessionsC.js';

export const GLOBAL_USER_PRESETS_KEY = 'astrosonic_global_user_presets';
export const DEFAULT_GLOBAL_PRESET_KEY = '01-battlefield-crackle';

const ORDERED = {
  ...SESSION_PRESETS_A,
  ...SESSION_PRESETS_B,
  ...SESSION_PRESETS_C,
};

export const FACTORY_GLOBAL_PRESETS = ORDERED;
