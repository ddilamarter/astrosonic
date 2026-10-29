import React, { useRef } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { SliderRow } from '../Common/SliderRow.jsx';

export function MasterRack({ onExportMidi, onExportWav, irEngine }) {
  const spatial = useAppStore((s) => s.spatial);
  const updateSpatial = useAppStore((s) => s.updateSpatial);

  const reverb = useAppStore((s) => s.reverb);
  const updateReverb = useAppStore((s) => s.updateReverb);

  const drawersOpen = useAppStore((s) => s.drawersOpen);
  const toggleDrawer = useAppStore((s) => s.toggleDrawer);

  const totalBars = useAppStore((s) => s.totalBars);
  const bpm = useAppStore((s) => s.bpm);
  const setBpm = useAppStore((s) => s.setBpm);
  const scale = useAppStore((s) => s.scale);
  const setScale = useAppStore((s) => s.setScale);

  const fileInputRef = useRef(null);

  // Tap Tempo calculation
  const tapTimesRef = useRef([]);
  const handleTapTempo = () => {
    const now = performance.now();
    const taps = tapTimesRef.current;
    if (taps.length > 0 && now - taps[taps.length - 1] > 2000) {
      tapTimesRef.current = [];
    }
    tapTimesRef.current.push(now);
    if (tapTimesRef.current.length > 4) {
      tapTimesRef.current.shift();
    }
    if (tapTimesRef.current.length >= 2) {
      let intervals = [];
      for (let i = 1; i < tapTimesRef.current.length; i++) {
        intervals.push(tapTimesRef.current[i] - tapTimesRef.current[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      const calculatedBpm = Math.round(60000 / avgInterval);
      setBpm(calculatedBpm);
    }
  };

  const phraseDurationSec = ((60 / bpm) * 4 * totalBars).toFixed(2);

  const handleIrPresetChange = async (presetKey) => {
    if (presetKey === 'custom') {
      if (fileInputRef.current) fileInputRef.current.click();
    } else {
      if (irEngine) {
        await irEngine.loadBuiltinPreset(presetKey);
      }
      updateReverb({ irPreset: presetKey, customIrName: null });
    }
  };

  const handleCustomFile = async (file) => {
    if (!file || !file.name.toLowerCase().endsWith('.wav')) {
      alert('Please upload a valid .wav Audio Impulse Response file.');
      return;
    }
    if (irEngine) {
      const buffer = await file.arrayBuffer();
      const success = await irEngine.loadCustomWav(buffer, file.name);
      if (success) {
        updateReverb({ irPreset: 'custom', customIrName: file.name });
      }
    }
  };

  return (
    <div className="col-right w-[320px] flex-shrink-0 flex flex-col overflow-y-auto">
      {/* 1. MUSICAL SYNC */}
      <div className="section-box sync-box">
        <h2 style={{ color: 'var(--accent)', borderBottomColor: 'var(--accent)', transition: 'color 0.3s, border-color 0.3s' }}>
          Musical Sync
        </h2>

        <div style={{ marginBottom: '18px' }}>
          <label style={{ background: 'none', padding: 0, fontSize: '0.85rem', display: 'flex', alignItems: 'center', color: 'var(--text-muted)', marginBottom: '6px' }}>
            <span>Key / Scale:</span>
            <Tooltip
              physics="Modal transposition lattice."
              utility="Try this with Pitch > Tune to Scale."
            />
          </label>
          <select id="scaleSelect" value={scale} onChange={(e) => setScale(e.target.value)}>
            <option value="cMinorPent">C Minor Pentatonic</option>
            <option value="gMinorPent">G Minor Pentatonic</option>
            <option value="aMinor">A Natural Minor (Aeolian)</option>
            <option value="dDorian">D Dorian Mode</option>
            <option value="cMajorPent">C Major Pentatonic</option>
            <option value="eMinor">E Natural Minor</option>
            <option value="fLydian">F Lydian Mode</option>
            <option value="cosmicPhrygian">D Phrygian Dominant</option>
            <option value="wholeTone">Whole Tone (Cosmic Drift)</option>
          </select>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <label style={{ background: 'none', padding: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Tempo (BPM):</label>
            <span id="bpmDisplay" style={{ fontSize: '0.85rem', color: 'var(--accent)', fontWeight: 700 }}>{bpm} BPM</span>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '10px' }}>
            <input
              type="number"
              id="tempoInput"
              value={bpm}
              min={40}
              max={240}
              step={1}
              onChange={(e) => setBpm(e.target.value)}
              style={{ width: '75px', textAlign: 'center', padding: '6px' }}
            />
            <input
              type="range"
              id="tempoSlider"
              min={40}
              max={220}
              value={bpm}
              step={1}
              onChange={(e) => setBpm(e.target.value)}
              style={{ flex: 1 }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              id="tapTempoBtn"
              onClick={handleTapTempo}
              style={{
                background: 'rgba(128,128,128,0.12)',
                border: '1px solid var(--border)',
                color: 'var(--text-main)',
                fontSize: '0.75rem',
                padding: '4px 10px',
                borderRadius: '4px',
                cursor: 'pointer',
                transition: '0.2s'
              }}
            >
              👆 Tap Tempo
            </button>
            <span id="loopLengthBadge" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
              {totalBars} Bar = {phraseDurationSec}s
            </span>
          </div>
        </div>
      </div>

      {/* 2. MASTER SPATIAL FIELD */}
      <div className="section-box">
        <h2>
          Master Spatial Field
          <Tooltip
            physics="Mid/Side matrix expanding high-frequency side phase while centering low frequencies."
            utility="Creates wide ambient soundstages with mono club sub stability."
          />
        </h2>
        <p className="section-desc">
          Sculpt the stereo image. Expand high frequencies past the speakers while anchoring low-end sub frequencies dead center.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '10px' }}>
          <SliderRow
            label="Stereo Width (M/S)"
            value={spatial.stereoWidth}
            displayValue={`${spatial.stereoWidth}% (${spatial.stereoWidth === 100 ? 'Natural' : spatial.stereoWidth > 100 ? 'Wide' : 'Narrow'})`}
            min={0}
            max={200}
            step={5}
            defaultValue={100}
            onChange={(stereoWidth) => updateSpatial({ stereoWidth })}
          />
          <SliderRow
            label="Mono Maker (Bass Crossover)"
            value={spatial.monoBass}
            min={0}
            max={300}
            step={10}
            defaultValue={140}
            unit=" Hz"
            onChange={(monoBass) => updateSpatial({ monoBass })}
          />
        </div>
      </div>

      {/* 3. COSMIC REVERB CHAMBER */}
      <div className="section-box">
        <h2>
          Cosmic Reverb Chamber
          <Tooltip
            physics="Dual-Engine Acoustic Processor. Choose algorithmic comb feedback or real-world OpenAIR impulse response convolution."
            utility="Cast cosmic signals into physical space models with phrase-tail loop wrapping."
          />
        </h2>
        <p className="section-desc">
          Cast cosmic signals into vast acoustic spaces with phrase-tail loop wrapping.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '10px' }}>
          <div className="param-card-header">
            <label className="param-title-group">
              <input
                type="checkbox"
                checked={reverb.enabled}
                onChange={(e) => {
                  updateReverb({ enabled: e.target.checked });
                  if (e.target.checked && !drawersOpen.reverb) toggleDrawer('reverb');
                }}
              />
              <span className="param-title">Enable Reverb Engine</span>
            </label>
            <span
              style={{
                fontSize: '0.75rem',
                color: reverb.enabled ? 'var(--accent)' : 'var(--text-muted)',
                marginLeft: 'auto'
              }}
            >
              {reverb.enabled ? 'Active' : 'Off'}
            </span>
          </div>

          <div className={`param-drawer ${reverb.enabled || drawersOpen.reverb ? 'open' : ''}`}>
            <div className="slider-row">
              <div className="slider-meta"><span>Acoustic Engine Mode</span></div>
              <select
                value={reverb.mode}
                onChange={(e) => updateReverb({ mode: e.target.value })}
                style={{ marginTop: '4px' }}
              >
                <option value="freeverb">Algorithmic (Schroeder / Freeverb)</option>
                <option value="ir">Convolution (OpenAIR IR Loader)</option>
              </select>
            </div>

            {/* Algorithmic Controls */}
            {reverb.mode === 'freeverb' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
                <div className="slider-row">
                  <div className="slider-meta"><span>Chamber Preset</span></div>
                  <select
                    value={reverb.preset}
                    onChange={(e) => {
                      const p = e.target.value;
                      let d = 2.0, damp = 6000, w = 30;
                      if (p === 'cavern') { d = 3.5; damp = 3500; w = 45; }
                      else if (p === 'void') { d = 6.0; damp = 2000; w = 60; }
                      else if (p === 'shimmer') { d = 4.0; damp = 12000; w = 35; }
                      updateReverb({ preset: p, decay: d, damp, wet: w });
                    }}
                    style={{ marginTop: '4px' }}
                  >
                    <option value="station">Orbital Station (Chamber 2.0s)</option>
                    <option value="cavern">Lunar Cavern (Resonant Cave 3.5s)</option>
                    <option value="void">Cosmic Void (Deep Space 6.0s)</option>
                    <option value="shimmer">Stellar Shimmer (Bright Ring 4.0s)</option>
                  </select>
                </div>
                <SliderRow
                  label="Decay Time (Space Size)"
                  value={reverb.decay}
                  min={0.5}
                  max={10.0}
                  step={0.1}
                  defaultValue={2.0}
                  unit=" s"
                  onChange={(decay) => updateReverb({ decay })}
                />
                <SliderRow
                  label="HF Damping (Absorption)"
                  value={reverb.damp}
                  displayValue={`${(reverb.damp / 1000).toFixed(1)} kHz`}
                  min={1000}
                  max={16000}
                  step={250}
                  defaultValue={6000}
                  onChange={(damp) => updateReverb({ damp })}
                />
              </div>
            )}

            {/* Convolution IR Controls */}
            {reverb.mode === 'ir' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
                <div className="slider-row">
                  <div className="slider-meta"><span>Impulse Response Preset</span></div>
                  <select
                    value={reverb.irPreset}
                    onChange={(e) => handleIrPresetChange(e.target.value)}
                    style={{ marginTop: '4px' }}
                  >
                    <option value="hangar">Subterranean Hangar (Space IR)</option>
                    <option value="dish">Orbital Dish Array (Deep Echo)</option>
                    <option value="cavern">Lunar Basalt Cave (Resonant)</option>
                    <option value="church">St. George Episcopal Church (OpenAIR)</option>
                    <option value="custom">📁 Custom WAV File Upload...</option>
                  </select>
                </div>

                <div
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      handleCustomFile(e.dataTransfer.files[0]);
                    }
                  }}
                  style={{
                    border: '1px dashed var(--accent)',
                    background: 'rgba(0, 229, 255, 0.05)',
                    padding: '12px',
                    borderRadius: '6px',
                    textAlign: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".wav,audio/wav"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleCustomFile(e.target.files[0]);
                      }
                    }}
                  />
                  <div style={{ fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 600 }}>
                    {reverb.customIrName ? `✅ Loaded: ${reverb.customIrName}` : '📥 Drag & Drop WAV or Click to Upload'}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Capped at 4.0s for instant offline convolution rendering
                  </div>
                </div>

                <SliderRow
                  label="Pre-Delay"
                  value={reverb.irPreDelay}
                  min={0}
                  max={200}
                  step={5}
                  defaultValue={0}
                  unit=" ms"
                  onChange={(irPreDelay) => updateReverb({ irPreDelay })}
                />
              </div>
            )}

            <div style={{ marginTop: '8px' }}>
              <SliderRow
                label="Dry / Wet Mix"
                value={reverb.wet}
                min={0}
                max={100}
                defaultValue={30}
                unit="%"
                onChange={(wet) => updateReverb({ wet })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 4. EXPORT & RENDER */}
      <div className="section-box" style={{ background: 'transparent', border: 'none', padding: 0 }}>
        <h2>Export & Render</h2>
        <button className="btn-export" onClick={onExportMidi}>
          Download MIDI (.mid)
          <br />
          <span style={{ fontSize: '0.75rem', fontWeight: 'normal' }}>
            Export {totalBars}-Bar @ {bpm} BPM in {scale}
          </span>
        </button>
        <button className="btn-export btn-primary" onClick={onExportWav}>
          Download Audio (.wav)
          <br />
          <span style={{ fontSize: '0.75rem', fontWeight: 'normal' }}>
            Direct Audification (Phrase Loop)
          </span>
        </button>
      </div>
    </div>
  );
}
