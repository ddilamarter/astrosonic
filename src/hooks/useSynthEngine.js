import { useEffect, useRef, useCallback } from 'react';
import { SynthEngine } from '../dsp/synth-engine.js';
import { SHAPER_HEADER_MIX_MODULES, SHAPER_HEADER_MIX_DEFAULTS } from '../constants/blueprintManifest.js';
import { updateEQTopology } from '../dsp/eq-engine.js';
import { getSharedIREngine } from '../dsp/ir-engine.js';
import { useAppStore, selectMetricBar, computeMetricBar } from '../store/useAppStore.js';
import { generateStandaloneMidiUri } from '../export/midi-export.js';
import { generateStandaloneWavBlob, mixMasterBus } from '../export/wav-export.js';
import { installEossProbe, summarizeReverbDiagnostics } from '../utils/eossProbe.js';
import { isParamGestureActive, subscribeParamGesture } from '../utils/paramGesture.js';
import { getVaultProbeBuffer } from '../components/archetypes/StagingBay/stagingAudio.js';

// Header-mix modules whose enabled=false must force effective wet to 0 on the live taps (0% === module muted).
const ENABLE_GATED_MIX_MODULES = ['overdrive', 'filter', 'density', 'delay'];
// Live Sound Shaper modules whose voice flags must be re-captured on shaper/enable edits (no PCM regen needed).
const LIVE_SHAPER_MODULES = ['overdrive', 'filter', 'pitch', 'density', 'delay', 'pan'];
// Trailing debounce for offline buffer regen while a DRY/WET fader is dragged or wheel-scrolled.
const MIX_REGEN_DEBOUNCE_MS = 120;
// Continuous drag / wheel keys: stream live every tick, defer the offline PCM regen until the gesture settles.
const FILTER_GESTURE_KEYS = ['cutoff', 'cutoffHigh', 'resonance'];
const PAN_GESTURE_KEYS = ['panLeft', 'panRight'];
// 06 OVERDRIVE drag keys (DRIVE CORRIDOR MIN / MAX, Mid Focus tone, Harmonic Warmth): PCM regen deferred while held.
const OVERDRIVE_GESTURE_KEYS = ['driveMin', 'driveMax', 'tone', 'warmth'];
// 02 PITCH / 09 RHYTHM drag keys (Modulation Depth, Octave, Tune to Scale, Glide, Rhythm depth / gate / thresh).
const PITCH_GESTURE_KEYS = ['depth', 'register', 'snap', 'glide'];
// 02 PITCH keys that the live voice reads per control-rate tick (shaperBase / pitchGlideMode): streamed live, never a PCM regen.
const PITCH_LIVE_KEYS = ['depth', 'glide', 'glideMode'];
// 02 PITCH keys that change voice structure (playback rate / shaper flags): a deferred drag of these keeps the synth.start() restart on release.
const PITCH_RESTART_KEYS = ['register', 'snap', 'soundShaper'];
const DENSITY_GESTURE_KEYS = ['depth', 'gate', 'thresh', 'shift', 'grooveSteps', 'grooveSlices', 'grooveSeed'];
// 11 ARPEGGIATOR drag keys (cascade / shimmer / steps / mix): PCM regen deferred while held.
const ARPEGGIATOR_GESTURE_KEYS = ['cascade', 'shimmer', 'timbre', 'steps'];
// Module gesture key -> edits that defer the offline PCM regen while that gesture is held (Sound Shaper patches included).
const GESTURE_DEFER_KEYS = Object.freeze({
  pitch: [...PITCH_GESTURE_KEYS, 'soundShaper'],
  filter: [...FILTER_GESTURE_KEYS, 'soundShaper'],
  overdrive: [...OVERDRIVE_GESTURE_KEYS, 'soundShaper'],
  density: [...DENSITY_GESTURE_KEYS, 'soundShaper'],
  arpeggiator: [...ARPEGGIATOR_GESTURE_KEYS],
});
// 04 REVERB: live-only path. Maps the SELECTED track's reverb module onto the shared ConvolverNode bus relay only.
// Per-track voice sends are driven by updateLiveTrackReverb; never triggers a full-track PCM rebuild.
const liveReverbParams = (state) => {
  const t = (state.tracks || []).find((tr) => tr.id === state.selectedTrackId) || (state.tracks || [])[0];
  const r = t?.mappingModules?.reverb || {};
  return {
    enabled: state.rackBypassed ? false : (r.enabled ?? false),
    mix: Number(r.mix ?? 30),
    decay: Number(r.decay ?? 2.0),
    damping: Number(r.damping ?? 6000),
    preDelay: Number(r.preDelay ?? 0),
    size: Number(r.size ?? 35),
    diffusion: Number(r.diffusion ?? 50),
    lowCut: Number(r.lowCut ?? 150),
    highDamp: Number(r.highDamp ?? r.damping ?? 12000),
    mode: r.mode || 'freeverb',
    preset: r.preset || 'station',
    shaper: r.soundShaper || null,
    shaperTarget: state.reverbShaperTarget,
  };
};

export function useSynthEngine() {
  const synthRef = useRef(null);
  const irEngineRef = useRef(null);
  const isUpdatingRef = useRef(false);
  const pendingUpdateRef = useRef(false);
  const triggerBufferUpdateRef = useRef(null);
  const flushRegenRef = useRef(null);
  // True while a full build is queued for the next animation frame (coalesces same-frame triggers)
  const buildScheduledRef = useRef(false);
  // trackId -> track object consumed by the last successful full build (lets per-track regen skip duplicates)
  const builtTracksRef = useRef(null);

  // Zustand state subscriptions
  const isPlaying = useAppStore((s) => s.isPlaying);
  const bpm = useAppStore((s) => s.bpm);
  const totalBars = useAppStore((s) => s.totalBars);
  const scale = useAppStore((s) => s.scale);
  const masterVolume = useAppStore((s) => s.masterVolume);
  const selectedTrackId = useAppStore((s) => s.selectedTrackId);
  const spatial = useAppStore((s) => s.spatial);
  const eq = useAppStore((s) => s.eq);
  const getConfigSnapshot = useAppStore((s) => s.getConfigSnapshot);
  const tracks = useAppStore((s) => s.tracks);
  const rackBypassed = useAppStore((s) => s.rackBypassed);
  const reverbShaperTarget = useAppStore((s) => s.reverbShaperTarget);

  // Full-regeneration key: the SET of track ids only (add / remove). Every per-track edit (dataset,
  // sculpting, reverb and the pitch / velocity / filter / overdrive / density / pan PCM modules)
  // regenerates just that track via the subscription below, and track selection never renders.
  // Mixer changes (volume / pan / mute / solo) are applied on the strips without re-rendering.
  const trackRenderKey = (tracks || []).map((t) => t.id).join('|');
  const trackMixerKey = JSON.stringify((tracks || []).map((t) => ({ id: t.id, mixer: t.mixer })));

  // Last voice-structure signature handed to synth.start() while playing (guards the mixer sync effect)
  const playbackStructureRef = useRef(null);
  // Last mixer key pushed via syncMixer (depth edits must never re-trigger a mixer sync)
  const mixerSyncedKeyRef = useRef(null);

  // Initialize SynthEngine & IREngine singletons on mount
  if (!synthRef.current) {
    synthRef.current = new SynthEngine();
  }
  if (!irEngineRef.current) {
    // Shared singleton (also used by ConvolutionLoader / CosmicReverbCard)
    irEngineRef.current = getSharedIREngine();
  }
  const synth = synthRef.current;
  const irEngine = irEngineRef.current;

  // Expose the engine so the Modulation Lab can dispatch live CV depth (synth.updateLiveModDepth)
  if (typeof window !== 'undefined') window.__astroSonicSynth = synth;
  // DEV-only read-only probe (TD-001 parity). Stripped from production builds via import.meta.env.DEV.
  if (import.meta.env.DEV) {
    installEossProbe({
      getTrackBuffer: (trackIndex) => {
        const trackId = synth.activeTracks?.[trackIndex]?.id ?? (tracks || [])[trackIndex]?.id;
        const st = trackId != null ? synth._renderStates?.get(trackId) : null;
        return st?.audioData ? { samples: st.audioData, sampleRate: 44100 } : null;
      },
      getVaultBuffer: () => getVaultProbeBuffer(),
      captureLiveOutput: (durationMs) => synth.captureLiveOutput(durationMs),
      captureStereoOutput: (durationMs) => synth.captureStereoOutput(durationMs),
      captureLiveDsp: (moduleKey, durationMs) => {
        const s = useAppStore.getState();
        const t = (s.tracks || []).find((x) => x.id === s.selectedTrackId) || (s.tracks || [])[0];
        return synth.captureLiveDspTrajectory(moduleKey, durationMs, t?.id ?? null);
      },
      setTrackShaper: (moduleId, patch) => {
        const s = useAppStore.getState();
        const t = (s.tracks || []).find((x) => x.id === s.selectedTrackId) || (s.tracks || [])[0];
        if (t) s.updateTrackSoundShaper(t.id, moduleId, patch);
        return Boolean(t);
      },
      setTrackModuleMix: (moduleId, mix) => {
        const s = useAppStore.getState();
        const t = (s.tracks || []).find((x) => x.id === s.selectedTrackId) || (s.tracks || [])[0];
        if (t) s.updateTrackModule(t.id, moduleId, 'mix', mix);
        return Boolean(t);
      },
      setTrackPanMode: (mode) => {
        const s = useAppStore.getState();
        const t = (s.tracks || []).find((x) => x.id === s.selectedTrackId) || (s.tracks || [])[0];
        if (t) s.updateTrackModule(t.id, 'pan', 'mode', mode);
        return Boolean(t);
      },
      setTrackPanCorridor: (panLeft, panRight) => {
        const s = useAppStore.getState();
        const t = (s.tracks || []).find((x) => x.id === s.selectedTrackId) || (s.tracks || [])[0];
        if (t) {
          s.updateTrackModule(t.id, 'pan', 'panLeft', panLeft);
          s.updateTrackModule(t.id, 'pan', 'panRight', panRight);
        }
        return Boolean(t);
      },
      setTrackModuleEnabled: (moduleId, enabled) => {
        const s = useAppStore.getState();
        const t = (s.tracks || []).find((x) => x.id === s.selectedTrackId) || (s.tracks || [])[0];
        if (t) s.updateTrackModule(t.id, moduleId, 'enabled', Boolean(enabled));
        return Boolean(t);
      },
      getStoreEnabled: (moduleId) => {
        const s = useAppStore.getState();
        const t = (s.tracks || []).find((x) => x.id === s.selectedTrackId) || (s.tracks || [])[0];
        const m = t?.mappingModules?.[moduleId];
        return m ? Boolean(m.enabled) : null;
      },
      getReverbDiagnostics: () => summarizeReverbDiagnostics(synth, useAppStore.getState().tracks, useAppStore.getState().selectedTrackId)
    });
  }

  // 1. Live Master Volume Update (No buffer regeneration required)
  useEffect(() => {
    synth.setMasterVolume(masterVolume);
  }, [synth, masterVolume]);

  // 1b. Live Event Horizon Ceiling mode (WaveShaper curve swap, no buffer regeneration)
  const masterLimiterMode = useAppStore((s) => s.masterLimiterMode);
  useEffect(() => {
    synth.setMasterLimiterMode(masterLimiterMode);
  }, [synth, masterLimiterMode]);

  // 1c. Master Bus Console (EQ / COMP / Spatial / Limiter): live, zipper-free parameter push.
  const masterBus = useAppStore((s) => s.masterBus);
  useEffect(() => {
    synth.setMasterBusParams(masterBus);
  }, [synth, masterBus]);

  // 1d. C3 Master Bus relay: [ RAW ] keeps the bus active (dry = 0 / wet = 1), identical to FX. RAW only bypasses the C2 rack.
  useEffect(() => {
    synth.setMasterBusRawBypass(rackBypassed);
  }, [synth, rackBypassed]);

  // 2. Live EQ Topology & Faders (Direct Web Audio BiquadFilter manipulation)
  useEffect(() => {
    if (synth.audioCtx && synth.eqNodes && synth.eqNodes.length > 0) {
      updateEQTopology(synth.audioCtx, synth.eqNodes, eq.topology, eq.bands);
    }
  }, [synth, eq.topology, eq.bands, eq.enabled]);

  // 2b. Live Reverb Insert: every track's own mappingModules.reverb drives its own voice (per-voice send).
  // The selected track only feeds the global bus relay. RAW / shaper-target edits re-apply to all voices.
  useEffect(() => {
    if (!synthRef.current) return;
    const state = useAppStore.getState();
    const config = state.getConfigSnapshot();
    (state.tracks || []).forEach((t) => synthRef.current.updateLiveTrackReverb(t.id, t, config));
    synthRef.current.updateLiveReverb(liveReverbParams(state));
  }, [rackBypassed, reverbShaperTarget]);

  // 2c-bis. Global Rack Bypass: immediate relay flip (dry/wet gains) + CV depth zeroing + pan restore.
  // The full PCM regeneration below (rackBypassed is a trigger dependency) applies RAW / FX to buffers.
  useEffect(() => {
    const state = useAppStore.getState();
    const tracks = state.tracks || [];
    // 1. Immediate mixer + relay sync (flips dry/wet gains instantly without waiting for async buffer regen)
    synth.syncMixer(tracks, getConfigSnapshot());
    // 2. Refresh all live CV depths (zeroes attenuverters in RAW, restores in FX)
    if (synth.refreshLiveCvDepths) synth.refreshLiveCvDepths();
    // 3. Restore pan offsets (zeroed in RAW, restored from module state in FX)
    tracks.forEach((t) => {
      const pm = t.mappingModules?.pan;
      const restored = pm && pm.enabled !== false ? (Number(pm.panLeft ?? -50) + Number(pm.panRight ?? 50)) / 2 : 0;
      synth.updateLiveParam(t.id, 'pan', 'panCenter', rackBypassed ? 0 : restored);
    });
  }, [synth, rackBypassed, getConfigSnapshot]);

  // 3. Synthesis Buffer Regeneration (Debounced via requestAnimationFrame)
  // Coalesced: triggers landing in the same frame (e.g. bpm + tracks from one preset switch) collapse into
  // ONE build that reads the latest store state at run time, so no intermediate build with old tracks + new BPM.
  const triggerBufferUpdate = useCallback(() => {
    if (buildScheduledRef.current) return;
    if (isUpdatingRef.current) {
      pendingUpdateRef.current = true; // queue instead of dropping
      return;
    }
    buildScheduledRef.current = true;
    isUpdatingRef.current = true;

    requestAnimationFrame(async () => {
      buildScheduledRef.current = false;
      const state = useAppStore.getState();
      const config = getConfigSnapshot();
      config.irEngineInstance = irEngine;
      config.selectedTrackId = state.selectedTrackId;
      synth.currentBpm = config.tempo;
      synth.totalBars = config.timeStretch;
      const metric = selectMetricBar(state);
      synth.barDuration = metric.phraseSeconds;
      synth.phraseDurationSec = metric.phraseSeconds;
      synth.audioDataSize = metric.bufferSamples;

      try {
        const liveTracks = state.tracks && state.tracks.length > 0 ? state.tracks : state.currentDataType;
        await synth.generateCosmicData(liveTracks, config);
        builtTracksRef.current = new Map((Array.isArray(liveTracks) ? liveTracks : []).map((t) => [t.id, t]));

        // transitionPreset owns the cold restart once its swap settles; a late-firing rebuild must not restart again.
        if (synth.isPlaying && !synth._presetTransitioning) {
          synth.start(Array.isArray(liveTracks) ? liveTracks : undefined);
        }
      } finally {
        isUpdatingRef.current = false;
        // Hand a parked regen back to the queue (single kick, no per-frame polling)
        flushRegenRef.current?.();
        // Replay any update requested while this render was in flight (prevents dropped updates)
        if (pendingUpdateRef.current) {
          pendingUpdateRef.current = false;
          triggerBufferUpdateRef.current?.();
        }
      }
    });
  }, [synth, irEngine, getConfigSnapshot]);
  triggerBufferUpdateRef.current = triggerBufferUpdate;

  // 2c. Track selection: re-point the visualizer / exporter mirror at the already rendered buffers.
  // No synthesis and no synth.start(), so playback continues seamlessly.
  useEffect(() => {
    synth.mirrorSelectedTrack(selectedTrackId);
  }, [synth, selectedTrackId]);

  // 3a. Per-track module bindings: store.updateTrackModule(trackId, moduleName, paramKey, val)
  //   - eq / pan offset -> synth.updateLiveParam(trackId, moduleName, paramKey, val)
  //     (real-time Web Audio node writes on that track's channel strip, no buffer regeneration)
  //   - pitch / velocity / filter / overdrive / density / reverb, pan mode+depth+enabled, dataType and
  //     dataSculpting -> regenerate ONLY the edited track's buffer (filter / overdrive are rendered
  //     into the PCM, so their strip nodes stay neutral and nothing is processed twice)
  // Disabling a live insert drives its node to the bypass value, so the toggle is audible immediately.
  useEffect(() => {
    const LIVE_BYPASS = {
      eq: { low: 0, lowMid: 0, mid: 0, highMid: 0, high: 0, topology: 'api' },
      // pan has no LIVE_BYPASS entry: the strip position is driven by panCenter (see PAN_GESTURE_KEYS below)
    };
    // 10 DELAY is LIVE-ONLY (OFFLINE_DELAY_BYPASS = true): never in REGEN_MODULES, never debounced into PCM regen.
    const REGEN_MODULES = ['pitch', 'velocity', 'filter', 'overdrive', 'density', 'eq', 'arpeggiator'];
    const PAN_REGEN_KEYS = ['enabled', 'mode', 'mix'];
    const pendingRegen = new Set();
    const hotSwapOnly = new Set(); // ids queued purely by a dataset revision (no voice restart needed)
    const pitchRestartDeferred = new Set(); // 02 PITCH track ids whose held drag touched PITCH_RESTART_KEYS
    // Continuous drag keys deferred while their gesture is active; released into pendingRegen once, on settle.
    const deferredRegen = { pitch: new Set(), filter: new Set(), pan: new Set(), overdrive: new Set(), density: new Set(), arpeggiator: new Set() };
    let frame = null;
    let disposed = false;
    // Track ids queued by a dataset revision (content changed under the same track object): never deduplicated
    const regenRequestedByDataset = new Set();

    const flushRegen = () => {
      frame = null;
      if (disposed || pendingRegen.size === 0) return;
      // A full render owns the shared per-track scratch buffers: park here (no per-frame re-queue);
      // the in-flight render's finally re-kicks the flush once via flushRegenRef.
      if (isUpdatingRef.current) return;
      isUpdatingRef.current = true;
      const state = useAppStore.getState();
      // A full build that already consumed this exact track object renders it; drop only that duplicate.
      // The record is consumed once so later edits (new track objects, dataset revisions) always regenerate.
      const built = builtTracksRef.current;
      builtTracksRef.current = null;
      const ids = [...pendingRegen].filter((id) => {
        const current = (state.tracks || []).find((t) => t.id === id);
        return !(built && current && built.get(id) === current && !regenRequestedByDataset.has(id));
      });
      regenRequestedByDataset.clear();
      // Skip synth.start() only when every queued track is a pure dataset hot-swap
      const skipRestart = ids.every((id) => hotSwapOnly.has(id)) && !ids.some((id) => pitchRestartDeferred.has(id));
      ids.forEach((id) => pitchRestartDeferred.delete(id));
      pendingRegen.clear();
      hotSwapOnly.clear();

      const config = getConfigSnapshot();
      config.irEngineInstance = irEngine;
      config.selectedTrackId = state.selectedTrackId;
      synth.currentBpm = config.tempo;
      synth.totalBars = config.timeStretch;
      const metric = selectMetricBar(state);
      synth.barDuration = metric.phraseSeconds;
      synth.phraseDurationSec = metric.phraseSeconds;
      synth.audioDataSize = metric.bufferSamples;

      const targets = (state.tracks || []).filter((t) => ids.includes(t.id));
      Promise.all(targets.map((t) => synth.regenerateTrackBuffer(t, config)))
        .then(() => {
          // Read live store state: mute / solo may have changed while the render was in flight
          if (!disposed && synth.isPlaying && !skipRestart && !synth._presetTransitioning) synth.start(useAppStore.getState().tracks);
        })
        .finally(() => {
          isUpdatingRef.current = false;
          // Replay any queued rapid RAW toggles that arrived during render
          if (pendingUpdateRef.current) {
            pendingUpdateRef.current = false;
            triggerBufferUpdateRef.current?.();
          }
          if (!disposed && pendingRegen.size > 0 && frame === null) {
            frame = requestAnimationFrame(flushRegen);
          }
        });
    };

    // Per-track trailing debounce for DRY/WET-only edits: live taps already glide every tick; the offline PCM
    // regen (voice.buffer / WAV export) fires only once the fader has settled for MIX_REGEN_DEBOUNCE_MS.
    const mixTimers = new Map(); // trackId -> { timer, moduleName, hotSwap }
    // hotSwap: same-length PCM swap in place (02 PITCH mix / shaper) => flushRegen skips the synth.start() restart.
    const scheduleMixRegen = (trackId, moduleName, hotSwap = false) => {
      const prev = mixTimers.get(trackId);
      if (prev !== undefined) clearTimeout(prev.timer);
      const timer = setTimeout(() => {
        mixTimers.delete(trackId);
        if (disposed) return;
        // Module gesture still held (drag paused past the debounce): hold the regen for the settle flush.
        if (deferredRegen[moduleName] && isParamGestureActive(moduleName)) {
          deferredRegen[moduleName].add(trackId);
          if (hotSwap) hotSwapOnly.add(trackId);
          return;
        }
        if (hotSwap) hotSwapOnly.add(trackId);
        pendingRegen.add(trackId);
        if (frame === null) frame = requestAnimationFrame(flushRegen);
      }, MIX_REGEN_DEBOUNCE_MS);
      mixTimers.set(trackId, { timer, moduleName, hotSwap });
    };


    const unsubscribeGesture = subscribeParamGesture((key, active) => {
      if (active || disposed) return;
      // Mix taps still inside their trailing debounce when this module's gesture ends: commit now, not 120 ms later.
      mixTimers.forEach((entry, trackId) => {
        if (entry.moduleName !== key) return;
        clearTimeout(entry.timer);
        mixTimers.delete(trackId);
        if (entry.hotSwap) hotSwapOnly.add(trackId);
        pendingRegen.add(trackId);
      });
      const deferred = deferredRegen[key];
      if (deferred) {
        // The settle flush re-renders the whole track from live state (Set-coalesced: one regen per track).
        deferred.forEach((trackId) => {
          pendingRegen.add(trackId);
          // 02 PITCH depth / glide drag is already live-streamed: the settle regen is a PCM hot-swap (no voice restart).
          if (key === 'pitch' && !pitchRestartDeferred.has(trackId)) hotSwapOnly.add(trackId);
        });
        deferred.clear();
      }
      if (pendingRegen.size > 0 && frame === null) frame = requestAnimationFrame(flushRegen);
    });
    flushRegenRef.current = () => {
      if (!disposed && pendingRegen.size > 0 && frame === null) frame = requestAnimationFrame(flushRegen);
    };

    const unsubscribe = useAppStore.subscribe((state, prevState) => {
      // Stage 3: a (re)registered custom dataset re-renders only the tracks bound to it (rAF-debounced).
      // flushRegen -> regenerateTrackBuffer hot-swaps the PCM behind a 20 ms micro-fade; no synth.start().
      const seq = state.customDatasetRevision?.seq;
      if (seq !== undefined && seq !== prevState.customDatasetRevision?.seq) {
        const revId = state.customDatasetRevision.id;
        (state.tracks || []).forEach((t) => {
          if (t.dataType === revId) { pendingRegen.add(t.id); hotSwapOnly.add(t.id); regenRequestedByDataset.add(t.id); }
        });
        if (pendingRegen.size > 0 && frame === null) frame = requestAnimationFrame(flushRegen);
      }
      if (state.tracks === prevState.tracks) return;
      (state.tracks || []).forEach((track) => {
        const before = (prevState.tracks || []).find((t) => t.id === track.id);
        if (!before) return;

        if (track.dataType !== before.dataType || track.dataSculpting !== before.dataSculpting) {
          pendingRegen.add(track.id);
          if (frame === null) frame = requestAnimationFrame(flushRegen);
        }

        if (track.exciterMode !== before.exciterMode) {
          pendingRegen.add(track.id);
          if (frame === null) frame = requestAnimationFrame(flushRegen);
        }

        // CV routing change on ANY track (e.g. clone onto a background track): re-render that track so its
        // filter / kinetic-gate / VCA chain rebinds; the post-render synth.start() restarts only changed voices.
        if (track.modulationMatrix !== before.modulationMatrix &&
            synth._modSignature(track.modulationMatrix) !== synth._modSignature(before.modulationMatrix)) {
          pendingRegen.add(track.id);
          if (frame === null) frame = requestAnimationFrame(flushRegen);
        }

        const modules = track.mappingModules || {};
        Object.keys(modules).forEach((moduleName) => {
          const next = modules[moduleName];
          const prev = before.mappingModules?.[moduleName];
          if (!next || next === prev) return;
          const changedKeys = Object.keys(next).filter((k) => !prev || prev[k] !== next[k]);
          if (changedKeys.length === 0) return;

          // Live Sound Shaper (06 OVERDRIVE / 08 PAN): re-capture voice flags now so toggles apply mid-playback.
          if (LIVE_SHAPER_MODULES.includes(moduleName) && (changedKeys.includes('soundShaper') || changedKeys.includes('enabled'))) {
            synth.syncLiveShaperState(track, getConfigSnapshot());
          }

          // Module 05 drawer faders also drive the live strip filter (the CV detune is anchored to it)
          if (moduleName === 'filter') {
            FILTER_GESTURE_KEYS.forEach((paramKey) => {
              if (changedKeys.includes(paramKey) && next[paramKey] !== undefined) {
                synth.updateLiveParam(track.id, 'filter', paramKey, next[paramKey]);
              }
            });
          }

          // 10 DELAY: live-only. enabled / time / feedback / mix all route straight to the live AudioParams.
          // Returns before the PCM debounce below, so no edit can ever trigger _renderTrackPCM.
          if (moduleName === 'delay') {
            synth.updateLiveDelay(track.id, next);
            return;
          }
          // 04 REVERB: live-only (ConvolverNode bus). Mute, mix, IR shape and shaper edits never rebuild PCM.
          // Placed above the SHAPER_HEADER_MIX_MODULES regen path so DRY/WET (mix) never reaches scheduleMixRegen.
          if (moduleName === 'reverb') {
            // Disabling 04 REVERB on a track whose last PCM render baked the reverb tail must rebuild that buffer
            // (regen without the tail); live-only toggling would leave the baked tail audible in voice.buffer.
            const reverbDisabled = next.enabled === false && prev?.enabled !== false;
            if (reverbDisabled && synth._renderStates?.get(track.id)?.reverbState?.baked) {
              pendingRegen.add(track.id);
              if (frame === null) frame = requestAnimationFrame(flushRegen);
            }
            synth.updateLiveTrackReverb(track.id, track, getConfigSnapshot());
            if (track.id === useAppStore.getState().selectedTrackId) {
              synth.updateLiveReverb(liveReverbParams(useAppStore.getState()));
            }
            return;
          }
          // 02 PITCH depth / glide / glideMode: re-capture the live detune target now (control-rate modulator picks it up).
          if (moduleName === 'pitch' && changedKeys.some((k) => PITCH_LIVE_KEYS.includes(k))) {
            synth.syncLiveShaperState(track, getConfigSnapshot());
          }
          // DRY/WET header mix: live dry/wet tap gains glide immediately; offline buffer re-renders via regen below.
          if (SHAPER_HEADER_MIX_MODULES.includes(moduleName) && (changedKeys.includes('mix') || (ENABLE_GATED_MIX_MODULES.includes(moduleName) && changedKeys.includes('enabled')))) {
            const mixOff = ENABLE_GATED_MIX_MODULES.includes(moduleName) && next.enabled === false;
            synth.updateLiveParam(track.id, moduleName, 'mix', mixOff ? 0 : (next.mix ?? SHAPER_HEADER_MIX_DEFAULTS[moduleName] ?? 100));
          }
          // DRY/WET-only edit: the live taps above already glided; defer the offline re-render (trailing debounce).
          if (SHAPER_HEADER_MIX_MODULES.includes(moduleName) && changedKeys.length === 1 && changedKeys[0] === 'mix') {
            scheduleMixRegen(track.id, moduleName, moduleName === 'pitch');
            return;
          }
          // Groove LOCK is UI-only state (no audible change): never triggers a PCM regen.
          if (moduleName === 'density' && changedKeys.every((k) => k === 'grooveLock')) return;
          if (REGEN_MODULES.includes(moduleName)) {
            // 02 PITCH enable / shaper / depth / glide / glideMode while playing: live state already applied above (no
            // voice restart needed); the PCM bake is coalesced into one trailing hot-swap regen instead of a full restart.
            if (moduleName === 'pitch' && synth.isPlaying && changedKeys.every((k) => k === 'enabled' || k === 'soundShaper' || PITCH_LIVE_KEYS.includes(k))) {
              scheduleMixRegen(track.id, moduleName, true);
              return;
            }
            // Shaper-only toggle while the transport plays: voice flags were re-captured live above, so the offline
            // bake (parity) is coalesced into one trailing regen instead of an immediate full-track PCM rebuild.
            if (LIVE_SHAPER_MODULES.includes(moduleName) && changedKeys.length === 1 && changedKeys[0] === 'soundShaper' && synth.isPlaying) {
              scheduleMixRegen(track.id, moduleName);
              return;
            }
            // Drag / wheel keys (pitch, filter, overdrive, density): PCM regen held while the module gesture is active, flushed once on release.
            const deferKeys = GESTURE_DEFER_KEYS[moduleName];
            if (deferKeys && changedKeys.every((k) => deferKeys.includes(k)) && isParamGestureActive(moduleName)) {
              deferredRegen[moduleName].add(track.id);
              if (moduleName === 'pitch' && changedKeys.some((k) => PITCH_RESTART_KEYS.includes(k))) pitchRestartDeferred.add(track.id);
              return;
            }
            // Discrete change: this immediate regen reads live state and supersedes any held drag entry.
            deferredRegen[moduleName]?.delete(track.id);
            hotSwapOnly.delete(track.id); // a discrete edit always restarts voices; drop any stale hot-swap flag
            pendingRegen.add(track.id);
            if (frame === null) frame = requestAnimationFrame(flushRegen);
            return;
          }

          // Stereo Field corridor LEFT / RIGHT: the centre streams to the live panner every tick (panCenter);
          // the PCM regen is deferred while the gesture is held and committed once on release.
          if (moduleName === 'pan' && changedKeys.some((k) => PAN_GESTURE_KEYS.includes(k))) {
            const centre = (Number(next.panLeft ?? -50) + Number(next.panRight ?? 50)) / 2;
            synth.updateLiveParam(track.id, 'pan', 'panCenter', state.rackBypassed || next.enabled === false ? 0 : centre);
            if (changedKeys.every((k) => PAN_GESTURE_KEYS.includes(k)) && isParamGestureActive('pan')) {
              deferredRegen.pan.add(track.id);
              return;
            }
            pendingRegen.add(track.id);
            if (frame === null) frame = requestAnimationFrame(flushRegen);
            return;
          }
          if (moduleName === 'pan' && changedKeys.some((k) => PAN_REGEN_KEYS.includes(k))) {
            pendingRegen.add(track.id);
            if (frame === null) frame = requestAnimationFrame(flushRegen);
          }

          const bypass = LIVE_BYPASS[moduleName];
          if (!bypass) return;
          const on = next.enabled !== false;
          Object.keys(bypass).forEach((paramKey) => {
            if (!changedKeys.includes(paramKey) && !changedKeys.includes('enabled')) return;
            const val = on && next[paramKey] !== undefined ? next[paramKey] : bypass[paramKey];
            synth.updateLiveParam(track.id, moduleName, paramKey, val);
          });
        });
      });
    });

    return () => {
      disposed = true;
      flushRegenRef.current = null;
      unsubscribe();
      mixTimers.forEach((entry) => clearTimeout(entry.timer));
      mixTimers.clear();
      unsubscribeGesture();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [synth, irEngine, getConfigSnapshot]);

  // Re-generate audio when core synthesis parameters change.
  // `spatial` is intentionally NOT a dependency: Master Bus Console width / mono edits live in the
  // store's masterBus and reach the live graph through setMasterBusParams (AudioParam smoothing only).
  useEffect(() => {
    triggerBufferUpdate();
  }, [
    triggerBufferUpdate,
    bpm,
    totalBars,
    scale,
    rackBypassed, // Global RAW / FX bypass regenerates every track
    trackRenderKey // Track set changes (add / remove) only
  ]);

  // 3b. Live track mixer (volume / pan / mute / solo) -> isolated channel strips, no re-render
  useEffect(() => {
    if (!synth.audioCtx) return;
    if (synth.isPlaying) {
      // Only act when the voice structure changed: track set / mixer (mute, solo, volume, pan) or the CV routing
      // structure (vector / destinations). Mod Lab depth faders and drawer edits never reach synth.start().
      // Mute / solo are excluded: they are handled glitch-free by syncMixer (True Bypass + per-strip unmute)
      const structureKey = trackRenderKey + '#' +
        (tracks || []).map((t) => synth._modSignature(t.modulationMatrix)).join(';');
      if (playbackStructureRef.current === structureKey) {
        // Non-structural edit: sync strip params ONLY when mixer props changed (never for modulationMatrix depth edits)
        if (mixerSyncedKeyRef.current !== trackMixerKey) {
          mixerSyncedKeyRef.current = trackMixerKey;
          synth.syncMixer(tracks);
        }
        return;
      }
      playbackStructureRef.current = structureKey;
      mixerSyncedKeyRef.current = trackMixerKey;
      synth.start(tracks); // re-triggers voices only when the track set or CV routing changed
    } else {
      playbackStructureRef.current = null;
      if (mixerSyncedKeyRef.current !== trackMixerKey) {
        mixerSyncedKeyRef.current = trackMixerKey;
        synth.syncMixer(tracks);
      }
    }
  }, [synth, tracks, trackMixerKey]);

  // 4. Play / Stop Transport Execution
  useEffect(() => {
    if (isPlaying) {
      if (!synth.isPlaying) {
        // Gesture armor: create the context and await resume() so the graph can never start while 'suspended'.
        let cancelled = false;
        (async () => {
          try {
            synth.initAudioContext();
            if (synth.audioCtx && synth.audioCtx.state === 'suspended') {
              await synth.audioCtx.resume();
            }
          } catch (err) {
            console.warn('[SynthEngine] AudioContext resume failed:', err);
          }
          if (!cancelled && useAppStore.getState().isPlaying && !synth.isPlaying) {
            synth.start(useAppStore.getState().tracks);
          }
        })();
        return () => { cancelled = true; };
      }
    } else {
      if (synth.isPlaying) {
        synth.stop();
      }
    }
  }, [synth, isPlaying]);

  // Exporters
  const exportMidi = useCallback(() => {
    const config = getConfigSnapshot();
    const uri = generateStandaloneMidiUri(
      synth.telemetryData,
      synth.audioDataSize,
      config,
      synth.totalBars,
      synth.currentBpm
    );
    const link = document.createElement('a');
    link.href = uri;
    link.download = `AstroSonic_${synth.currentDataType}_${synth.currentBpm}BPM_${config.scale}.mid`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [synth, getConfigSnapshot]);

  const exportWav = useCallback(async () => {
    const state = useAppStore.getState();
    const metric = computeMetricBar(state.bpm, state.totalBars);
    const size = synth.audioDataSize || metric.bufferSamples;
    if (!size) return;

    const all = state.tracks || [];
    const soloed = all.filter((t) => synth._isTrackSolo(t));
    const audible = soloed.length > 0 ? soloed : all.filter((t) => !synth._isTrackMuted(t));

    // Live buffers are skipReverb renders (per-voice convolver only). Re-render reverb-enabled audible tracks
    // through the full offline applyReverb tail so the exported .wav preserves the complete reverb tail.
    const exportConfig = getConfigSnapshot();
    exportConfig.irEngineInstance = irEngine;
    exportConfig.selectedTrackId = state.selectedTrackId;
    for (const t of audible) {
      if (t.mappingModules?.reverb?.enabled) {
        await synth.generateTrackBuffer(t, exportConfig, { skipReverb: false });
      }
    }

    const entries = audible.map((t) => {
      const st = synth._renderStates.get(t.id);
      const left = st?.audioDataL || st?.audioData || null;
      const right = st?.audioDataR || st?.audioData || null;
      if (!left) return null;
      const pm = t.mappingModules?.pan;
      const offset = (pm && pm.enabled !== false) ? ((Number(pm.panLeft ?? -50) + Number(pm.panRight ?? 50)) / 2) / 2 : 0;
      const pan = synth._panToNode(t.pan ?? t.mixer?.pan ?? 0) + synth._panToNode(offset);
      return { left, right, gain: synth._trackVolume(t), pan };
    }).filter(Boolean);
    if (entries.length === 0) return;

    const { left, right } = mixMasterBus(
      entries,
      size,
      (Number(state.masterVolume) || 0) / 100,
      state.masterLimiterMode,
      state.masterBus,
      Boolean(state.rackBypassed)
    );
    const wavBlob = generateStandaloneWavBlob(left, right, size);

    const bars = state.totalBars;
    const bpmVal = state.bpm;
    let fileName;
    if (audible.length === 1) {
      const slug = String(audible[0].name || audible[0].id).replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Track';
      fileName = `AstroSonic_${slug}_${bars}Bar_${bpmVal}BPM.wav`;
    } else {
      fileName = `AstroSonic_MasterMix_${bars}Bar_${bpmVal}BPM.wav`;
    }

    const url = URL.createObjectURL(wavBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [synth, getConfigSnapshot, irEngine]);

  return {
    synth,
    irEngine,
    exportMidi,
    exportWav,
    triggerBufferUpdate
  };
}
