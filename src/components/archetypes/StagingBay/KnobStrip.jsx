import React, { useEffect } from 'react';
import { PLAY_LENGTHS } from './sanitizerDsp.js';
import { Tip, btnClass } from './benchUi.jsx';
import { LatchingButton } from '../../Primitives/LatchingButton.jsx';
import { L2RotaryKnob } from '../../Primitives/L2RotaryKnob.jsx';
import { L2Fader } from '../../Primitives/L2Fader.jsx';

const mono = { fontFamily: 'monospace' };
const rackStyle = {
  background: 'var(--panel-bg)',
  border: '1px solid #161e2e',
  borderRadius: 4,
  padding: 6,
  minWidth: 0,
  overflow: 'hidden'
};

const LENGTH_STEPS = PLAY_LENGTHS.map((b) => ({ value: b, label: `${b} ${b === 1 ? 'Bar' : 'Bars'}` }));
const POLARITY_STEPS = [
  { value: false, label: 'Normal Polarity' },
  { value: true, label: 'Invert Polarity' }
];
const SPIKE_STEPS = [
  { value: false, label: 'OFF' },
  { value: true, label: '±3σ CLAMP' }
];
const AUTO_HOME = { label: 'AUTO', sublabel: 'NORMALIZED', value: 'AUTO' };

// Double-click resets the knob to its canonical default (wrapper-level, so the shared L2RotaryKnob primitive is untouched).
function KnobCell({ title, tip, slot, onReset, children }) {
  return (
    <div
      data-slot={slot}
      onDoubleClick={onReset}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0, overflow: 'visible' }}
    >
      <div style={{ ...mono, fontSize: 10, fontWeight: 700, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4 }}>
        {title}
        <Tip text={tip} slot={`${slot}-tip`} />
      </div>
      {children}
    </div>
  );
}

export function KnobStrip({ params, onParams }) {
  return (
    <div
      data-slot="prep-knob-strip"
      style={{ ...rackStyle, overflow: 'visible', padding: '8px 8px 12px' }}
    >
      <div
        data-slot="prep-knob-panel"
        className="tactile-chassis rounded"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', justifyItems: 'center', alignItems: 'start', minWidth: 0, border: '1px solid var(--border)', padding: '4px 8px 6px' }}
      >
        <KnobCell slot="knob-length" title="PLAY LENGTH" tip="How many bars of music the dataset is stretched across before it loops." onReset={() => onParams({ bars: 2 })}>
          <L2RotaryKnob size="compact" mode="stepped" value={params.bars} onChange={(v) => onParams({ bars: v })} steps={LENGTH_STEPS} dataSlot="prep-length" />
        </KnobCell>
        <KnobCell slot="knob-slew" title="SMOOTH CLICKS" tip="Slew limiter, 0–40 ms. Rounds off abrupt jumps that would otherwise click." onReset={() => onParams({ slewMs: 0 })}>
          <L2RotaryKnob size="compact" mode="continuous" value={params.slewMs} onChange={(v) => onParams({ slewMs: Math.round(v) })} min={0} max={40} step={1} unit="ms" dataSlot="prep-slew" />
        </KnobCell>
        <KnobCell slot="knob-invert" title="INVERT DIPS" tip="Flips the data upside down so valleys become accents (peaks)." onReset={() => onParams({ flipDips: false })}>
          <L2RotaryKnob size="compact" mode="stepped" value={!!params.flipDips} onChange={(v) => onParams({ flipDips: v })} steps={POLARITY_STEPS} dataSlot="prep-flip" />
        </KnobCell>
        <KnobCell slot="knob-spikes" title="REMOVE SPIKES" tip="Clamps outliers beyond ±3 standard deviations so one glitch doesn't flatten the rest." onReset={() => onParams({ removeSpikes: false })}>
          <L2RotaryKnob size="compact" mode="stepped" value={!!params.removeSpikes} onChange={(v) => onParams({ removeSpikes: v })} steps={SPIKE_STEPS} dataSlot="prep-spikes" />
        </KnobCell>
        <KnobCell slot="knob-clean" title="CLEAN DATA" tip="AUTO normalizes the level automatically. Turn past the detent for a manual 0.00–1.00 trim." onReset={() => onParams({ autoLevelOn: false })}>
          <L2RotaryKnob
            size="compact"
            mode="switched"
            value={params.autoLevelOn ? params.autoLevel : 'AUTO'}
            onChange={(v) => (v === 'AUTO' ? onParams({ autoLevelOn: false }) : onParams({ autoLevelOn: true, autoLevel: v }))}
            homeDetent={AUTO_HOME}
            min={0}
            max={1}
            step={0.01}
            dataSlot="prep-autolevel"
          />
        </KnobCell>
      </div>
    </div>
  );
}

export function TransportBar({ playing, volume, listen, onPlay, onStop, onVolume, onListen }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code !== 'Space') return;
      const t = e.target;
      const tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || (t && t.isContentEditable)) return;
      e.preventDefault();
      if (playing) onStop();
      else onPlay();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [playing, onPlay, onStop]);

  return (
    <div
      data-slot="sanitizer-transport"
      style={{ ...rackStyle, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}
    >
      <LatchingButton
        dataSlot="transport-rocker"
        pressed={playing}
        pressedLabel="✕ STOP"
        releasedLabel="▶ PLAY"
        onPress={(isPressed) => (isPressed ? onPlay() : onStop())}
      />
      <div data-slot="sanitizer-volume" style={{ display: 'flex', alignItems: 'center', gap: 8, ...mono, fontSize: 11 }}>
        VOLUME
        <L2Fader orientation="horizontal" size="compact" length={140} min={0} max={100} step={1} unit="%" value={volume} onChange={onVolume} label="Volume" dataSlot="sanitizer-volume-fader" />
      </div>
      <div data-slot="listen-switch" style={{ display: 'flex', alignItems: 'center', gap: 4, ...mono, fontSize: 11 }}>
        DSP MONITOR
        <button type="button" data-slot="listen-prepared" aria-pressed={listen === 'prepared'} className={btnClass(listen === 'prepared')} onClick={() => onListen('prepared')}>
          PREPARED
        </button>
        <span>vs</span>
        <button type="button" data-slot="listen-original" aria-pressed={listen === 'original'} className={btnClass(listen === 'original')} onClick={() => onListen('original')}>
          RAW
        </button>
      </div>
    </div>
  );
}
