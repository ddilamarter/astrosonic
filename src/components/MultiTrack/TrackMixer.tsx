import React from 'react';
import { useAudioStore } from '../../store/useAudioStore';

/**
 * TrackMixer Component
 * Example component demonstrating multi-track mixer controls
 */
export function TrackMixer() {
  const tracks = useAudioStore((state) => state.tracks);
  const activeTrackId = useAudioStore((state) => state.activeTrackId);
  const {
    addTrack,
    removeTrack,
    setActiveTrack,
    updateTrackGain,
    updateTrackPan,
    updateTrackMute,
    updateTrackSolo
  } = useAudioStore();

  return (
    <div className="track-mixer p-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Multi-Track Mixer</h2>
        <button
          onClick={() => addTrack()}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Add Track
        </button>
      </div>

      <div className="tracks-container flex gap-2 overflow-x-auto">
        {tracks.map((track) => (
          <div
            key={track.id}
            className={`track-strip flex flex-col items-center p-3 rounded border-2 min-w-[120px] ${
              activeTrackId === track.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-300 bg-white'
            }`}
            onClick={() => setActiveTrack(track.id)}
          >
            {/* Track Name */}
            <h3 className="text-sm font-semibold mb-2 text-center truncate w-full">
              {track.name}
            </h3>

            {/* Mute/Solo Buttons */}
            <div className="flex gap-2 mb-3">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  updateTrackMute(track.id, !track.isMuted);
                }}
                className={`px-2 py-1 text-xs rounded font-semibold ${
                  track.isMuted
                    ? 'bg-red-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                M
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  updateTrackSolo(track.id, !track.isSoloed);
                }}
                className={`px-2 py-1 text-xs rounded font-semibold ${
                  track.isSoloed
                    ? 'bg-yellow-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                S
              </button>
            </div>

            {/* Volume Fader */}
            <div className="fader-container flex flex-col items-center mb-3">
              <input
                type="range"
                orient="vertical"
                min="0"
                max="1"
                step="0.01"
                value={track.gain}
                onChange={(e) => updateTrackGain(track.id, parseFloat(e.target.value))}
                className="h-32 w-8"
                style={{
                  writingMode: 'bt-lr',
                  WebkitAppearance: 'slider-vertical',
                  appearance: 'slider-vertical'
                }}
                onClick={(e) => e.stopPropagation()}
              />
              <span className="text-xs mt-2">{Math.round(track.gain * 100)}%</span>
            </div>

            {/* Pan Control */}
            <div className="pan-control w-full mb-3">
              <label className="text-xs block text-center mb-1">Pan</label>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.01"
                value={track.pan}
                onChange={(e) => updateTrackPan(track.id, parseFloat(e.target.value))}
                className="w-full"
                onClick={(e) => e.stopPropagation()}
              />
              <div className="text-xs text-center mt-1">
                {track.pan < -0.1 ? 'L' : track.pan > 0.1 ? 'R' : 'C'}
              </div>
            </div>

            {/* Remove Button */}
            {tracks.length > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeTrack(track.id);
                }}
                className="text-xs text-red-500 hover:text-red-700"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
