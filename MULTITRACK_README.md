# Multi-Track Architecture - Quick Reference

## Files Created

### Core Implementation
1. **`src/store/useAudioStore.ts`** - Zustand store for track state management
2. **`src/audio/audioEngine.ts`** - AudioTrackGraph and AudioEngine classes
3. **`src/hooks/useAudioEngine.ts`** - React hook for audio engine integration

### Example Components
4. **`src/components/MultiTrack/TrackMixer.tsx`** - Example mixer UI
5. **`src/components/MultiTrack/TrackEffects.tsx`** - Example effects panel

## Quick Start

```typescript
// 1. Import stores and hooks
import { useAudioStore } from './store/useAudioStore';
import { useAudioEngine } from './hooks/useAudioEngine';

// 2. Use in your component
function MyComponent() {
  const { tracks, addTrack, updateTrackGain } = useAudioStore();
  const { playTrack, stopTrack } = useAudioEngine();

  // Add a track
  const handleAdd = () => addTrack();

  // Play audio on a track
  const handlePlay = (trackId, audioBuffer) => {
    playTrack(trackId, audioBuffer, true); // true = loop
  };

  // Adjust gain
  const handleGain = (trackId, gain) => {
    updateTrackGain(trackId, gain); // 0.0 to 1.0
  };
}
```

## Signal Flow

Each track follows this node chain:
```
Source → WaveShaper → Compressor → EQ(Low) → EQ(Mid) → EQ(High) 
→ StereoPanner → TrackGain → MasterGain → Analyser → Destination
```

## Key Features

- **Smooth parameter ramping** (50ms) prevents audio artifacts
- **Mute uses gain ramping** (source keeps playing)
- **Solo mode** automatically mutes non-soloed tracks
- **Per-track effects**: Overdrive, 3-band EQ, Compressor
- **Master bus** sums all tracks to single analyser

## API Reference

### useAudioStore Actions
- `addTrack()` - Create new track
- `removeTrack(id)` - Delete track (prevents removing last)
- `updateTrackGain(id, gain)` - Set volume (0-1)
- `updateTrackPan(id, pan)` - Set pan (-1 to 1)
- `updateTrackMute(id, bool)` - Toggle mute
- `updateTrackSolo(id, bool)` - Toggle solo
- `updateTrackEQ(id, {low, mid, high})` - Set EQ (-12 to +12 dB)
- `updateTrackCompressor(id, {enabled, ratio})` - Compressor settings
- `setActiveTrack(id)` - Select track for editing

### useAudioEngine Methods
- `playTrack(trackId, audioBuffer, loop)` - Start playback
- `stopTrack(trackId)` - Stop playback
- `stopAllTracks()` - Stop everything
- `setMasterVolume(vol)` - Master volume (0-1)
- `getAnalyser()` - Get analyser node for visualization

## Integration with Existing Code

The multi-track system coexists with the existing SynthEngine. You can:
1. Keep using SynthEngine for single-track workflows
2. Gradually migrate components to multi-track
3. Use both systems in different parts of the app

## Browser Support

Requires modern Web Audio API:
- Chrome 56+
- Firefox 53+
- Safari 14.1+
- Edge 79+
