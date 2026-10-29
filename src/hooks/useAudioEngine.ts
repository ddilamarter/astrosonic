import { useEffect, useRef, useCallback } from 'react';
import { AudioEngine, AudioTrackGraph } from '../audio/audioEngine';
import { useAudioStore } from '../store/useAudioStore';
import type { Track } from '../store/useAudioStore';

/**
 * React Hook for managing the AudioEngine and synchronizing with track state
 */
export function useAudioEngine() {
  const engineRef = useRef<AudioEngine | null>(null);
  
  // Subscribe to track state
  const tracks = useAudioStore((state) => state.tracks);
  const activeTrackId = useAudioStore((state) => state.activeTrackId);

  // Initialize AudioEngine once on mount
  useEffect(() => {
    if (!engineRef.current) {
      engineRef.current = new AudioEngine();
      
      // Initialize track graphs for existing tracks
      const initialTracks = useAudioStore.getState().tracks;
      initialTracks.forEach(track => {
        engineRef.current!.createTrack(track.id);
      });
    }

    return () => {
      // Cleanup on unmount
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
    };
  }, []);

  // Synchronize track graphs with store state
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const currentTrackIds = new Set(tracks.map(t => t.id));
    const engineTrackIds = new Set(engine.trackGraphs.keys());

    // Create missing tracks
    for (const track of tracks) {
      if (!engineTrackIds.has(track.id)) {
        engine.createTrack(track.id);
      }
    }

    // Remove deleted tracks
    for (const trackId of engineTrackIds) {
      if (!currentTrackIds.has(trackId)) {
        engine.removeTrack(trackId);
      }
    }

    // Apply track settings to all graphs
    tracks.forEach(track => {
      const trackGraph = engine.getTrack(track.id);
      if (trackGraph) {
        trackGraph.applyTrackSettings(track);
      }
    });

    // Apply solo/mute logic
    engine.applySoloMuteLogic(tracks);
  }, [tracks]);

  // Convenience methods
  const getEngine = useCallback((): AudioEngine | null => {
    return engineRef.current;
  }, []);

  const getTrackGraph = useCallback((trackId: string): AudioTrackGraph | undefined => {
    return engineRef.current?.getTrack(trackId);
  }, []);

  const getActiveTrackGraph = useCallback((): AudioTrackGraph | undefined => {
    if (!activeTrackId || !engineRef.current) return undefined;
    return engineRef.current.getTrack(activeTrackId);
  }, [activeTrackId]);

  const playTrack = useCallback((trackId: string, audioBuffer: AudioBuffer, loop: boolean = true) => {
    const trackGraph = engineRef.current?.getTrack(trackId);
    if (trackGraph) {
      engineRef.current?.resume();
      trackGraph.playBuffer(audioBuffer, loop);
    }
  }, []);

  const stopTrack = useCallback((trackId: string) => {
    const trackGraph = engineRef.current?.getTrack(trackId);
    trackGraph?.stop();
  }, []);

  const stopAllTracks = useCallback(() => {
    engineRef.current?.stopAll();
  }, []);

  const setMasterVolume = useCallback((volume: number) => {
    engineRef.current?.setMasterVolume(volume);
  }, []);

  const getAnalyser = useCallback((): AnalyserNode | undefined => {
    return engineRef.current?.getAnalyser();
  }, []);

  return {
    engine: getEngine(),
    getTrackGraph,
    getActiveTrackGraph,
    playTrack,
    stopTrack,
    stopAllTracks,
    setMasterVolume,
    getAnalyser
  };
}
