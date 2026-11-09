import React, { useState } from 'react';
import { L2Fader } from '../components/Primitives/L2Fader.jsx';

const OCTAVES = [
  { value: 0, label: 'SUB' },
  { value: 1, label: 'BAS' },
  { value: 2, label: 'MID' },
  { value: 3, label: 'HI' },
];

const SPEC_TEXT = `[PM DIRECTIVE SPEC / CLINE PROMPT FORMULA]
"In Card {X}, mount L2-FDR in {vertical|horizontal} mode (size="{standard|compact}", length={N}px), range {min}..{max}{unit}, bound to {state}."
• Standard Console Throw: In Master Bar, mount L2-FDR in vertical mode (size="standard", length=180px), range 0..100%, bound to volume.
• Compact Drawer Throw:   In Card 02, mount L2-FDR in vertical mode (size="compact", length=110px), with 4 detent steps: [SUB, BAS, MID, HI], bound to octave.
• Horizontal Crossfader:  In Card 04, mount L2-FDR in horizontal mode (size="standard", length=220px), range 0..40ms, bound to slewMs.
• Compact Trim Fader:     In Card 05, mount L2-FDR in horizontal mode (size="compact", length=140px), range -10..+10dB, bound to trimDb.`;

function Bay({ title, slot, children }) {
  return (
    <div
      data-slot={slot}
      className="rounded border p-4 flex flex-col items-center"
      style={{ borderColor: '#1a2233', background: 'rgba(8,12,20,0.4)', minHeight: 280 }}
    >
      <div className="font-mono text-xs text-gray-400 mb-4">{title}</div>
      {children}
    </div>
  );
}

export function FaderCatalogCard() {
  const [volume, setVolume] = useState(70);
  const [octave, setOctave] = useState(2);
  const [slewMs, setSlewMs] = useState(12);
  const [trimDb, setTrimDb] = useState(0);

  return (
    <div data-slot="fdr-catalog">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Bay title="BAY 01 // STANDARD VERTICAL 160px 0–100%" slot="fdr-bay-1">
          <L2Fader
            orientation="vertical"
            value={volume}
            onChange={setVolume}
            min={0}
            max={100}
            step={1}
            unit="%"
            label="VOL"
            size="standard"
            length={160}
            dataSlot="L2-FDR-vol"
          />
        </Bay>
        <Bay title="BAY 02 // COMPACT VERTICAL 120px DETENTS" slot="fdr-bay-2">
          <L2Fader
            orientation="vertical"
            value={octave}
            onChange={setOctave}
            min={0}
            max={3}
            step={1}
            label="OCT"
            size="compact"
            length={120}
            steps={OCTAVES}
            dataSlot="L2-FDR-oct"
          />
        </Bay>
        <Bay title="BAY 03 // STANDARD HORIZONTAL 220px 0–40ms" slot="fdr-bay-3">
          <L2Fader
            orientation="horizontal"
            value={slewMs}
            onChange={setSlewMs}
            min={0}
            max={40}
            step={1}
            unit="ms"
            label="SLEW"
            size="standard"
            length={220}
            dataSlot="L2-FDR-slew"
          />
        </Bay>
        <Bay title="BAY 04 // COMPACT HORIZONTAL 150px TRIM" slot="fdr-bay-4">
          <L2Fader
            orientation="horizontal"
            value={trimDb}
            onChange={setTrimDb}
            min={-10}
            max={10}
            step={1}
            unit="dB"
            label="TRIM"
            size="compact"
            length={150}
            dataSlot="L2-FDR-trim"
          />
        </Bay>
      </div>
      <pre
        data-slot="fdr-spec"
        className="mt-4 p-4 rounded text-xs font-mono overflow-x-auto"
        style={{ background: '#05080e', border: '1px solid #1a2233', color: '#9fb3c8', whiteSpace: 'pre-wrap' }}
      >
        {SPEC_TEXT}
      </pre>
    </div>
  );
}

export default FaderCatalogCard;
