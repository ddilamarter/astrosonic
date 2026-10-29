# AstroSonic Multi-Track Web Audio API Architecture

Complete documentation available in the repository.
See /docs folder for usage examples and API reference.

## Quick Start

### 1. Import the stores and hooks
```typescript
import { useAudioStore } from './store/useAudioStore';
import { useAudioEngine } from './hooks/useAudioEngine';
```

### 2. Add and manage tracks
```typescript
const { addTrack, updateTrackGain } = useAudioStore();
const { playTrack } = useAudioEngine();

addTrack();
```

### 3. Signal Flow
Each track: Source -> WaveShaper -> Compressor -> 3×EQ -> Pan -> Gain -> Master -> Analyser -> Output

See full documentation in code comments.
