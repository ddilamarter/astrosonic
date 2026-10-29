import { useEffect, useRef, useCallback } from 'react';
import { SynthEngine } from '../dsp/synth-engine.js';
import { updateEQTopology } from '../dsp/eq-engine.js';
import { IREngine } from '../dsp/ir-engine.js';
import { useAppStore } from '../store/useAppStore.js';
import { generateStandaloneMidiUri } from '../export/midi-export.js';
import { generateStandaloneWavBlob } from '../export/wav-export.js';

export function useSynthEngine() {
  const synthRef = useRef(null);
  const irEngineRef = useRef(null);
  const isUpdatingRef = useRef(false);

  // Zustand state subscriptions
  const isPlaying = useAppStore((s) => s.isPlaying);
  const bpm = useAppStore((s) => s.bpm);
  const totalBars = useAppStore((s) => s.totalBars);
  const scale = useAppStore((s) => s.scale);
  const masterVolume = useAppStore((s) => s.masterVolume);
  const currentDataType = useAppStore((s) => s.currentDataType);
  const pitch = useAppStore((s) => s.pitch);
  const velocity = useAppStore((s) => s.velocity);
  const filter = useAppStore((s) => s.filter);
  const density = useAppStore((s) => s.density);
  const pan = useAppStore((s) => s.pan);
  const overdrive = useAppStore((s) => s.overdrive);
  const sculpt = useAppStore((s) => s.sculpt);
  const spatial = useAppStore((s) => s.spatial);
  const reverb = useAppStore((s) => s.reverb);
  const eq = useAppStore((s) => s.eq);
  const getConfigSnapshot = useAppStore((s) => s.getConfigSnapshot);

  // Initialize SynthEngine & IREngine singletons on mount
  if (!synthRef.current) {
    synthRef.current = new SynthEngine();
  }
  if (!irEngineRef.current) {
    irEngineRef.current = new IREngine();
    irEngineRef.current.loadBuiltinPreset('hangar');
  }
  const synth = synthRef.current;
  const irEngine = irEngineRef.current;

  // 1. Live Master Volume Update (No buffer regeneration required)
  useEffect(() => {
    synth.setMasterVolume(masterVolume);
  }, [synth, masterVolume]);

  // 2. Live EQ Topology & Faders (Direct Web Audio BiquadFilter manipulation)
  useEffect(() => {
    if (synth.audioCtx && synth.eqNodes && synth.eqNodes.length > 0) {
      updateEQTopology(synth.audioCtx, synth.eqNodes, eq.topology, eq.bands);
    }
  }, [synth, eq.topology, eq.bands, eq.enabled]);

  // 3. Synthesis Buffer Regeneration (Debounced via requestAnimationFrame)
  const triggerBufferUpdate = useCallback(() => {
    if (isUpdatingRef.current) return;
    isUpdatingRef.current = true;

    requestAnimationFrame(async () => {
      const config = getConfigSnapshot();
      config.irEngineInstance = irEngine;
      synth.currentBpm = config.tempo;
      synth.totalBars = config.timeStretch;
      const singleBarSec = (60 / synth.currentBpm) * 4;
      synth.barDuration = singleBarSec * synth.totalBars;
      synth.audioDataSize = Math.round(44100 * synth.barDuration);

      await synth.generateCosmicData(currentDataType, config);

      if (synth.isPlaying) {
        synth.start();
      }
      isUpdatingRef.current = false;
    });
  }, [synth, irEngine, currentDataType, getConfigSnapshot]);

  // Re-generate audio when core synthesis parameters change
  useEffect(() => {
    triggerBufferUpdate();
  }, [
    triggerBufferUpdate,
    currentDataType,
    bpm,
    totalBars,
    scale,
    pitch,
    velocity,
    filter,
    density,
    pan,
    overdrive,
    sculpt,
    spatial,
    reverb
  ]);

  // 4. Play / Stop Transport Execution
  useEffect(() => {
    if (isPlaying) {
      if (!synth.isPlaying) {
        synth.start();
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

  const exportWav = useCallback(() => {
    if (!synth.audioDataL || synth.audioDataSize === 0) return;
    const config = getConfigSnapshot();
    const wavBlob = generateStandaloneWavBlob(synth.audioDataL, synth.audioDataR, synth.audioDataSize);
    const url = URL.createObjectURL(wavBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `AstroSonic_${synth.currentDataType}_${synth.currentBpm}BPM_${config.scale}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [synth, getConfigSnapshot]);

  return {
    synth,
    irEngine,
    exportMidi,
    exportWav,
    triggerBufferUpdate
  };
}
