/**
 * Basic Multi-Track Usage Example
 */

import { useAudioStore } from '../src/store/useAudioStore';
import { useAudioEngine } from '../src/hooks/useAudioEngine';

// Example 1: Create and manage tracks
export function example1_BasicTrackManagement() {
  const { tracks, addTrack, removeTrack, updateTrackGain } = useAudioStore();
  
  // Add a new track
  addTrack();
  
  // Get the new track
  const newTrack = tracks[tracks.length - 1];
  console.log('Created track:', newTrack.id);
  
  // Update track gain
  updateTrackGain(newTrack.id, 0.5);
  
  // Remove track (won't remove if it's the last one)
  removeTrack(newTrack.id);
}

// Example 2: Play audio on tracks
export function example2_PlayAudio() {
  const { tracks } = useAudioStore();
  const { playTrack, stopTrack, engine } = useAudioEngine();
  
  if (!engine) return;
  
  // Create a simple test tone
  const sampleRate = 44100;
  const buffer = engine.getContext().createBuffer(2, sampleRate * 2, sampleRate);
  
  // Fill buffer with sine wave
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.sin(2 * Math.PI * 440 * i / sampleRate) * 0.3;
    }
  }
  
  // Play on first track
  if (tracks[0]) {
    playTrack(tracks[0].id, buffer, true);
  }
}

// Example 3: Control effects
export function example3_Effects() {
  const { tracks, updateTrackEQ, updateTrackCompressor } = useAudioStore();
  
  if (!tracks[0]) return;
  
  const trackId = tracks[0].id;
  
  // Boost bass, cut highs
  updateTrackEQ(trackId, { low: 6, mid: 0, high: -3 });
  
  // Enable compression
  updateTrackCompressor(trackId, { enabled: true, ratio: 4 });
}

// Example 4: Solo/Mute
export function example4_SoloMute() {
  const { tracks, updateTrackMute, updateTrackSolo } = useAudioStore();
  
  if (tracks.length < 2) return;
  
  // Mute first track
  updateTrackMute(tracks[0].id, true);
  
  // Solo second track (automatically mutes all others)
  updateTrackSolo(tracks[1].id, true);
}
