import { create } from 'zustand';

/**
 * Track Object Interface
 * Represents a single audio track with its own dataset, mix settings, and effects chain
 */
export interface Track {
  id: string;
  name: string;
  datasetId: string;
  gain: number;        // 0.0 to 1.0
  pan: number;         // -1.0 (L) to 1.0 (R)
  isMuted: boolean;
  isSoloed: boolean;
  effects: {
    overdrive: boolean;
    drive: number;     // 0-100
    eq: {
      low: number;     // -12 to +12 dB
      mid: number;
      high: number;
    };
    compressor: {
      enabled: boolean;
      ratio: number;   // 1-20
    };
  };
}

/**
 * Audio Store State Interface
 */
interface AudioStore {
  // --- TRACK STATE ---
  tracks: Track[];
  activeTrackId: string | null;

  // --- TRACK CRUD ACTIONS ---
  addTrack: () => void;
  removeTrack: (id: string) => void;
  updateTrack: (id: string, partialState: Partial<Track>) => void;
  setActiveTrack: (id: string | null) => void;

  // --- TRACK PROPERTY UPDATERS (Convenience Methods) ---
  updateTrackGain: (id: string, gain: number) => void;
  updateTrackPan: (id: string, pan: number) => void;
  updateTrackMute: (id: string, isMuted: boolean) => void;
  updateTrackSolo: (id: string, isSoloed: boolean) => void;
  updateTrackEffects: (id: string, effects: Partial<Track['effects']>) => void;
  updateTrackEQ: (id: string, eq: Partial<Track['effects']['eq']>) => void;
  updateTrackCompressor: (id: string, compressor: Partial<Track['effects']['compressor']>) => void;

  // --- UTILITY METHODS ---
  getTrackById: (id: string) => Track | undefined;
  getActiveTrack: () => Track | undefined;
  hasSoloedTracks: () => boolean;
}

/**
 * Generate a unique track ID
 */
const generateTrackId = (): string => {
  return `track_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Create a new track with default settings
 */
const createDefaultTrack = (name: string = 'New Track', datasetId: string = 'sdo-quiet'): Track => ({
  id: generateTrackId(),
  name,
  datasetId,
  gain: 0.8,
  pan: 0.0,
  isMuted: false,
  isSoloed: false,
  effects: {
    overdrive: false,
    drive: 50,
    eq: {
      low: 0,
      mid: 0,
      high: 0
    },
    compressor: {
      enabled: false,
      ratio: 4
    }
  }
});

/**
 * Zustand Audio Store for Multi-Track Management
 */
const MAX_TRACKS = 3;

export const useAudioStore = create<AudioStore>((set, get) => ({
  // Initialize with one default track
  tracks: [createDefaultTrack('Track 1', 'sdo-quiet')],
  activeTrackId: null,

  // --- TRACK CRUD ACTIONS ---

  addTrack: () => {
    if (get().tracks.length >= MAX_TRACKS) return;
    const tracks = get().tracks;
    const trackNumber = tracks.length + 1;
    const newTrack = createDefaultTrack(`Track ${trackNumber}`, 'sdo-quiet');
    
    set({ 
      tracks: [...tracks, newTrack],
      activeTrackId: newTrack.id 
    });
  },

  removeTrack: (id: string) => {
    const { tracks, activeTrackId } = get();
    
    // Prevent removing the last track
    if (tracks.length <= 1) {
      console.warn('Cannot remove the last track');
      return;
    }

    const filteredTracks = tracks.filter(track => track.id !== id);
    const newActiveId = activeTrackId === id 
      ? (filteredTracks[0]?.id || null)
      : activeTrackId;

    set({ 
      tracks: filteredTracks,
      activeTrackId: newActiveId
    });
  },

  updateTrack: (id: string, partialState: Partial<Track>) => {
    set((state) => ({
      tracks: state.tracks.map(track =>
        track.id === id 
          ? { ...track, ...partialState }
          : track
      )
    }));
  },

  setActiveTrack: (id: string | null) => {
    // Validate track exists if id is not null
    if (id !== null) {
      const track = get().tracks.find(t => t.id === id);
      if (!track) {
        console.warn(`Track with id ${id} not found`);
        return;
      }
    }
    set({ activeTrackId: id });
  },

  // --- TRACK PROPERTY UPDATERS ---

  updateTrackGain: (id: string, gain: number) => {
    get().updateTrack(id, { gain: Math.max(0, Math.min(1, gain)) });
  },

  updateTrackPan: (id: string, pan: number) => {
    get().updateTrack(id, { pan: Math.max(-1, Math.min(1, pan)) });
  },

  updateTrackMute: (id: string, isMuted: boolean) => {
    get().updateTrack(id, { isMuted });
  },

  updateTrackSolo: (id: string, isSoloed: boolean) => {
    get().updateTrack(id, { isSoloed });
  },

  updateTrackEffects: (id: string, effects: Partial<Track['effects']>) => {
    const track = get().getTrackById(id);
    if (!track) return;

    get().updateTrack(id, {
      effects: { ...track.effects, ...effects }
    });
  },

  updateTrackEQ: (id: string, eq: Partial<Track['effects']['eq']>) => {
    const track = get().getTrackById(id);
    if (!track) return;

    get().updateTrack(id, {
      effects: {
        ...track.effects,
        eq: { ...track.effects.eq, ...eq }
      }
    });
  },

  updateTrackCompressor: (id: string, compressor: Partial<Track['effects']['compressor']>) => {
    const track = get().getTrackById(id);
    if (!track) return;

    get().updateTrack(id, {
      effects: {
        ...track.effects,
        compressor: { ...track.effects.compressor, ...compressor }
      }
    });
  },

  // --- UTILITY METHODS ---

  getTrackById: (id: string) => {
    return get().tracks.find(track => track.id === id);
  },

  getActiveTrack: () => {
    const { tracks, activeTrackId } = get();
    if (!activeTrackId) return undefined;
    return tracks.find(track => track.id === activeTrackId);
  },

  hasSoloedTracks: () => {
    return get().tracks.some(track => track.isSoloed);
  }
}));
