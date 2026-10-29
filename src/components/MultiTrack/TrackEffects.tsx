import React from 'react';
import { useAudioStore } from '../../store/useAudioStore';

interface TrackEffectsProps {
  trackId: string;
}

/**
 * TrackEffects Component
 * Example component for controlling per-track effects
 */
export function TrackEffects({ trackId }: TrackEffectsProps) {
  const track = useAudioStore((state) => state.getTrackById(trackId));
  const {
    updateTrackEQ,
    updateTrackCompressor,
    updateTrackEffects
  } = useAudioStore();

  if (!track) {
    return <div>Track not found</div>;
  }

  return (
    <div className="track-effects p-4 bg-gray-50 rounded">
      <h3 className="text-lg font-bold mb-4">{track.name} - Effects</h3>

      {/* Overdrive Section */}
      <section className="mb-6">
        <h4 className="font-semibold mb-2">Overdrive</h4>
        <div className="flex items-center gap-2 mb-2">
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={track.effects.overdrive}
              onChange={(e) =>
                updateTrackEffects(track.id, { overdrive: e.target.checked })
              }
              className="mr-2"
            />
            Enable
          </label>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm w-16">Drive:</label>
          <input
            type="range"
            min="0"
            max="100"
            value={track.effects.drive}
            onChange={(e) =>
              updateTrackEffects(track.id, { drive: parseFloat(e.target.value) })
            }
            className="flex-1"
            disabled={!track.effects.overdrive}
          />
          <span className="text-sm w-12 text-right">{track.effects.drive}</span>
        </div>
      </section>

      {/* EQ Section */}
      <section className="mb-6">
        <h4 className="font-semibold mb-2">3-Band EQ</h4>
        
        <div className="flex items-center gap-2 mb-2">
          <label className="text-sm w-16">Low:</label>
          <input
            type="range"
            min="-12"
            max="12"
            step="0.5"
            value={track.effects.eq.low}
            onChange={(e) =>
              updateTrackEQ(track.id, { low: parseFloat(e.target.value) })
            }
            className="flex-1"
          />
          <span className="text-sm w-16 text-right">
            {track.effects.eq.low > 0 ? '+' : ''}
            {track.effects.eq.low.toFixed(1)} dB
          </span>
        </div>

        <div className="flex items-center gap-2 mb-2">
          <label className="text-sm w-16">Mid:</label>
          <input
            type="range"
            min="-12"
            max="12"
            step="0.5"
            value={track.effects.eq.mid}
            onChange={(e) =>
              updateTrackEQ(track.id, { mid: parseFloat(e.target.value) })
            }
            className="flex-1"
          />
          <span className="text-sm w-16 text-right">
            {track.effects.eq.mid > 0 ? '+' : ''}
            {track.effects.eq.mid.toFixed(1)} dB
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-sm w-16">High:</label>
          <input
            type="range"
            min="-12"
            max="12"
            step="0.5"
            value={track.effects.eq.high}
            onChange={(e) =>
              updateTrackEQ(track.id, { high: parseFloat(e.target.value) })
            }
            className="flex-1"
          />
          <span className="text-sm w-16 text-right">
            {track.effects.eq.high > 0 ? '+' : ''}
            {track.effects.eq.high.toFixed(1)} dB
          </span>
        </div>
      </section>

      {/* Compressor Section */}
      <section>
        <h4 className="font-semibold mb-2">Compressor</h4>
        <div className="flex items-center gap-2 mb-2">
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={track.effects.compressor.enabled}
              onChange={(e) =>
                updateTrackCompressor(track.id, { enabled: e.target.checked })
              }
              className="mr-2"
            />
            Enable
          </label>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm w-16">Ratio:</label>
          <input
            type="range"
            min="1"
            max="20"
            step="0.5"
            value={track.effects.compressor.ratio}
            onChange={(e) =>
              updateTrackCompressor(track.id, { ratio: parseFloat(e.target.value) })
            }
            className="flex-1"
            disabled={!track.effects.compressor.enabled}
          />
          <span className="text-sm w-16 text-right">
            {track.effects.compressor.ratio.toFixed(1)}:1
          </span>
        </div>
      </section>
    </div>
  );
}
