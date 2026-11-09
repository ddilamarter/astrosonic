import React, { useEffect, useRef, useState } from 'react';
import { L2RotaryKnob } from '../components/Primitives/L2RotaryKnob.jsx';

const N = 400;
const MS_PER_SAMPLE = 0.25;

const POLARITY_STEPS = [
  { value: false, label: 'Normal Polarity' },
  { value: true, label: 'Invert Polarity' },
];

const SLEW_STEPS = [
  { value: 0, label: '0 ms', sublabel: 'RAW' },
  { value: 3, label: '3 ms', sublabel: 'DE-CLICK' },
  { value: 12, label: '12 ms', sublabel: 'SMOOTH' },
  { value: 40, label: '40 ms', sublabel: 'GLIDE' },
];

const SPEC_TEXT = `[PM DIRECTIVE SPEC / CLINE PROMPT FORMULA]
"In Card {X}, mount L2-ROT in {stepped|continuous|switched} mode (size="{standard|compact}"), [{params}], bound to {state}."
• Standard 4-Step Detented: In Card 04, mount L2-ROT in stepped mode (size="standard") with 4 positions: [0ms RAW, 3ms DE-CLICK, 12ms SMOOTH, 40ms GLIDE], bound to slewMs.
• Compact Binary Switch:    In Card 03, mount L2-ROT in stepped mode (size="compact") with 2 positions: [Normal Polarity, Invert Polarity], bound to invertDips.
• Compact Switched Pot:     In Card 02, mount L2-ROT in switched mode (size="compact") with home detent 'AUTO' and range 0.00..1.00, bound to autoLevel.
• Compact Continuous:       In Card 05, mount L2-ROT in continuous mode (size="compact") from 0 to 40ms, bound to slewMs.`;

function buildWave(slewMs, inverted) {
  const out = new Array(N);
  let y = 0;
  const a = slewMs <= 0 ? 1 : 1 - Math.exp(-MS_PER_SAMPLE / slewMs);
  for (let i = 0; i < N; i++) {
    const ms = i * MS_PER_SAMPLE;
    let x = ms >= 15 && ms < 85 ? 0.7 : 0;
    if (ms >= 45 && ms < 55) x = -0.5;
    if (inverted) x = -x;
    y += (x - y) * a;
    out[i] = y;
  }
  return out;
}

function Variation({ title, slot, children }) {
  return (
    <div
      data-slot={slot}
      style={{ background: '#161d2a', border: '1px solid #2c3a57', borderRadius: 6, padding: 12 }}
    >
      <div className="text-xs font-mono text-gray-400 mb-3 text-center">{title}</div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>{children}</div>
    </div>
  );
}

export function RotaryCatalogCard() {
  const [invertDips, setInvertDips] = useState(false);
  const [slewMs, setSlewMs] = useState(12);
  const [autoLevel, setAutoLevel] = useState('AUTO');
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas && canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#06080d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#161d2a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    const wave = buildWave(slewMs, invertDips);
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    wave.forEach((v, i) => {
      const px = (i / (N - 1)) * w;
      const py = h / 2 - v * (h * 0.42);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }, [slewMs, invertDips]);

  return (
    <div data-slot="rot-catalog">
      {/* Tier 1: Standard (64px) */}
      <div className="text-sm font-mono text-cyan-400 mb-2 mt-4">TIER 1: STANDARD (64px)</div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Variation title="VAR 01 // 2-STEP BINARY" slot="rot-var-1">
          <L2RotaryKnob
            size="standard"
            mode="stepped"
            value={invertDips}
            onChange={setInvertDips}
            steps={POLARITY_STEPS}
            label="Polarity"
            dataSlot="rot-var-1-knob"
          />
        </Variation>
        <Variation title="VAR 02 // 4-STEP DETENTED" slot="rot-var-2">
          <L2RotaryKnob
            size="standard"
            mode="stepped"
            value={slewMs}
            onChange={setSlewMs}
            steps={SLEW_STEPS}
            label="Slew"
            dataSlot="rot-var-2-knob"
          />
        </Variation>
        <Variation title="VAR 03 // CONTINUOUS 0–40ms" slot="rot-var-3">
          <L2RotaryKnob
            size="standard"
            mode="continuous"
            value={slewMs}
            onChange={setSlewMs}
            min={0}
            max={40}
            unit="ms"
            taper="log"
            label="Slew"
            dataSlot="rot-var-3-knob"
          />
        </Variation>
        <Variation title="VAR 04 // SWITCHED POT: AUTO + 0.00–1.00" slot="rot-var-4">
          <L2RotaryKnob
            size="standard"
            mode="switched"
            value={autoLevel}
            onChange={setAutoLevel}
            homeDetent={{ label: 'AUTO', sublabel: 'NORMALIZED', value: 'AUTO' }}
            min={0}
            max={1}
            step={0.01}
            label="Auto Level"
            dataSlot="rot-var-4-knob"
          />
        </Variation>
      </div>
      
      {/* Tier 2: Compact (48px) */}
      <div className="text-sm font-mono text-cyan-400 mb-2 mt-6">TIER 2: COMPACT (48px)</div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Variation title="VAR 01 // 2-STEP BINARY" slot="rot-var-1-compact">
          <L2RotaryKnob
            size="compact"
            mode="stepped"
            value={invertDips}
            onChange={setInvertDips}
            steps={POLARITY_STEPS}
            label="Polarity"
            dataSlot="rot-var-1-knob-compact"
          />
        </Variation>
        <Variation title="VAR 02 // 4-STEP DETENTED" slot="rot-var-2-compact">
          <L2RotaryKnob
            size="compact"
            mode="stepped"
            value={slewMs}
            onChange={setSlewMs}
            steps={SLEW_STEPS}
            label="Slew"
            dataSlot="rot-var-2-knob-compact"
          />
        </Variation>
        <Variation title="VAR 03 // CONTINUOUS 0–40ms" slot="rot-var-3-compact">
          <L2RotaryKnob
            size="compact"
            mode="continuous"
            value={slewMs}
            onChange={setSlewMs}
            min={0}
            max={40}
            unit="ms"
            taper="log"
            label="Slew"
            dataSlot="rot-var-3-knob-compact"
          />
        </Variation>
        <Variation title="VAR 04 // SWITCHED POT: AUTO + 0.00–1.00" slot="rot-var-4-compact">
          <L2RotaryKnob
            size="compact"
            mode="switched"
            value={autoLevel}
            onChange={setAutoLevel}
            homeDetent={{ label: 'AUTO', sublabel: 'NORMALIZED', value: 'AUTO' }}
            min={0}
            max={1}
            step={0.01}
            label="Auto Level"
            dataSlot="rot-var-4-knob-compact"
          />
        </Variation>
      </div>
      
      <div className="mt-4" data-slot="rot-scope" style={{ border: '1px solid #2c3a57', borderRadius: 6, overflow: 'hidden' }}>
        <div className="text-xs font-mono text-gray-400 px-3 py-1" style={{ background: '#161d2a' }}>
          SCOPE // SLEW {Math.round(slewMs)}ms • {invertDips ? 'INVERT' : 'NORMAL'}
        </div>
        <canvas ref={canvasRef} width={600} height={120} style={{ width: '100%', height: 120, display: 'block' }} />
      </div>
      <pre
        data-slot="rot-pm-spec"
        className="mt-4 text-xs font-mono"
        style={{
          background: '#06080d',
          border: '1px solid #2c3a57',
          borderRadius: 6,
          padding: 12,
          color: '#00e5ff',
          whiteSpace: 'pre-wrap',
          margin: 0,
          lineHeight: 1.6,
        }}
      >
        {SPEC_TEXT}
      </pre>
    </div>
  );
}

export default RotaryCatalogCard;
