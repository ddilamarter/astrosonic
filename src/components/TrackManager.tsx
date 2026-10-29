import React, { useState } from 'react';
import { Plus, Trash2, ChevronDown } from 'lucide-react';
import { useAudioStore } from '../store/useAudioStore';

// Dataset catalog
const DATASETS = [
  { id: 'sdo-quiet', name: 'Quiet Sun', category: 'Solar' },
  { id: 'sdo-flare', name: 'X-Class Flare', category: 'Solar' },
  { id: 'sdo-cme', name: 'CME Shockwave', category: 'Solar' },
  { id: 'pulsar-vela', name: 'Vela Pulsar', category: 'Pulsars' },
  { id: 'pulsar-crab', name: 'Crab Pulsar', category: 'Pulsars' },
  { id: 'ligo-chirp', name: 'LIGO GW150914', category: 'LIGO' },
  { id: 'ligo-neutron', name: 'LIGO GW170817', category: 'LIGO' },
  { id: 'exo-trappist', name: 'TRAPPIST-1b', category: 'Exoplanets' }
];

export function TrackManager() {
  const tracks = useAudioStore((state) => state.tracks);
  const activeTrackId = useAudioStore((state) => state.activeTrackId);
  const {
    addTrack, removeTrack, setActiveTrack, updateTrack,
    updateTrackGain, updateTrackPan, updateTrackMute, updateTrackSolo, hasSoloedTracks
  } = useAudioStore();
  
  const [expandedTrackId, setExpandedTrackId] = useState<string | null>(null);

  const isSoloActive = hasSoloedTracks();

  return (
    <div className="col-left w-[300px] flex-shrink-0 flex flex-col bg-space-darker border-r border-space-border">
      <div className="p-4 border-b border-space-border">
        <h2 className="text-lg font-bold text-space-text mb-1">🎚️ Track Mixer</h2>
        <p className="text-xs text-space-muted">Polyphonic multi-track controller</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {tracks.map((track) => {
          const isActive = track.id === activeTrackId;
          const isAudible = isSoloActive ? track.isSoloed : !track.isMuted;

          return (
            <div
              key={track.id}
              onClick={() => setActiveTrack(track.id)}
              className={`track-card relative rounded-lg p-3 cursor-pointer transition-all ${
                isActive
                  ? 'bg-space-accent/20 border-2 border-space-accent shadow-lg'
                  : 'bg-space-card border border-space-border hover:border-space-accent/50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-space-text truncate">{track.name}</div>
                </div>
                {tracks.length > 1 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); removeTrack(track.id); }}
                    className="ml-2 p-1 text-space-muted hover:text-red-400 transition-colors"
                    title="Delete Track"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              {/* Dataset Selector */}
              <div className="mb-3">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedTrackId(expandedTrackId === track.id ? null : track.id);
                  }}
                  className="w-full flex items-center justify-between px-2 py-1 text-xs bg-space-darker rounded hover:bg-space-card transition-colors"
                >
                  <span className="truncate">{DATASETS.find(d => d.id === track.datasetId)?.name || track.datasetId}</span>
                  <ChevronDown size={12} className={`transition-transform ${expandedTrackId === track.id ? 'rotate-180' : ''}`} />
                </button>
                
                {expandedTrackId === track.id && (
                  <div className="mt-1 max-h-32 overflow-y-auto bg-space-darker rounded border border-space-border">
                    {DATASETS.map(dataset => (
                      <button
                        key={dataset.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateTrack(track.id, { datasetId: dataset.id });
                          setExpandedTrackId(null);
                        }}
                        className={`w-full text-left px-2 py-1 text-xs hover:bg-space-accent/20 transition-colors ${
                          track.datasetId === dataset.id ? 'bg-space-accent/30 font-semibold' : ''
                        }`}
                      >
                        {dataset.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2 mb-3">
                <button
                  onClick={(e) => { e.stopPropagation(); updateTrackMute(track.id, !track.isMuted); }}
                  className={`flex-1 px-2 py-1 text-xs font-bold rounded ${
                    track.isMuted ? 'bg-red-500 text-white' : 'bg-space-card border border-space-border text-space-text'
                  }`}
                >M</button>
                <button
                  onClick={(e) => { e.stopPropagation(); updateTrackSolo(track.id, !track.isSoloed); }}
                  className={`flex-1 px-2 py-1 text-xs font-bold rounded ${
                    track.isSoloed ? 'bg-yellow-500 text-black' : 'bg-space-card border border-space-border text-space-text'
                  }`}
                >S</button>
              </div>

              <div className="mb-3">
                <div className="flex justify-between text-xs text-space-muted mb-1">
                  <span>Volume</span>
                  <span className="val-badge">{Math.round(track.gain * 100)}%</span>
                </div>
                <input type="range" min="0" max="1" step="0.01" value={track.gain}
                  onChange={(e) => { e.stopPropagation(); updateTrackGain(track.id, parseFloat(e.target.value)); }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-space-muted mb-1">
                  <span>Pan</span>
                  <span className="val-badge">
                    {track.pan < -0.1 ? `L${Math.abs(Math.round(track.pan * 100))}` :
                     track.pan > 0.1 ? `R${Math.round(track.pan * 100)}` : 'C'}
                  </span>
                </div>
                <input type="range" min="-1" max="1" step="0.01" value={track.pan}
                  onChange={(e) => { e.stopPropagation(); updateTrackPan(track.id, parseFloat(e.target.value)); }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full"
                />
              </div>

              {!isAudible && <div className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full animate-pulse" />}
              {isAudible && track.isSoloed && <div className="absolute top-2 right-2 w-2 h-2 bg-yellow-500 rounded-full" />}
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-space-border">
        <button onClick={addTrack}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-space-accent hover:bg-space-accent/80 text-white font-semibold rounded-lg transition-colors"
        >
          <Plus size={18} /> Add Celestial Track
        </button>
      </div>
    </div>
  );
}

