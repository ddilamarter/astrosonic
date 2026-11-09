import React from 'react';
import { SteppedDial } from './SteppedDial.jsx';

const DETENTS = [
  { id: 'SUB', slot: 'SUB', angle: -60, range: '20–80 Hz' },
  { id: 'BAS', slot: 'BAS', angle: -20, range: '80–320 Hz' },
  { id: 'MID', slot: 'MID', angle: 20, range: '320–1280 Hz' },
  { id: 'HI', slot: 'HI', angle: 60, range: '1.2–5.1 kHz' },
];

export function OctaveRotary({ value = 'MID', onChange, 'data-slot': dataSlot = 'pitch-rot' }) {
  const active = DETENTS.find((d) => d.id === value) || DETENTS[1];
  const text = `${active.id} // ${active.range}`;
  return (
    <SteppedDial
      detents={DETENTS}
      activeId={active.id}
      onSelect={onChange}
      readout={text}
      dataSlot={dataSlot}
      dataValue={value}
      ariaLabel="Octave rotary"
      dialAria={{ 'aria-valuetext': text }}
    />
  );
}

export default OctaveRotary;