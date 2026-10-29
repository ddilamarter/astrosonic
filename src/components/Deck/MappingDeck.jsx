import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { SliderRow } from '../Common/SliderRow.jsx';

export function MappingDeck() {
  const pitch = useAppStore((s) => s.pitch);
  const updatePitch = useAppStore((s) => s.updatePitch);
  const velocity = useAppStore((s) => s.velocity);
  const updateVelocity = useAppStore((s) => s.updateVelocity);
  const filter = useAppStore((s) => s.filter);
  const updateFilter = useAppStore((s) => s.updateFilter);
  const overdrive = useAppStore((s) => s.overdrive);
  const updateOverdrive = useAppStore((s) => s.updateOverdrive);
  const pan = useAppStore((s) => s.pan);
  const updatePan = useAppStore((s) => s.updatePan);
  const density = useAppStore((s) => s.density);
  const updateDensity = useAppStore((s) => s.updateDensity);
  const sculpt = useAppStore((s) => s.sculpt);
  const updateSculpt = useAppStore((s) => s.updateSculpt);
  const totalBars = useAppStore((s) => s.totalBars);
  const setTotalBars = useAppStore((s) => s.setTotalBars);
  const bpm = useAppStore((s) => s.bpm);

  const drawersOpen = useAppStore((s) => s.drawersOpen);
  const toggleDrawer = useAppStore((s) => s.toggleDrawer);

  const eq = useAppStore((s) => s.eq);
  const setEqEnabled = useAppStore((s) => s.setEqEnabled);
  const setEqTopology = useAppStore((s) => s.setEqTopology);
  const updateEqBand = useAppStore((s) => s.updateEqBand);

  const phraseDurationSec = ((60 / bpm) * 4 * totalBars).toFixed(2);

  return (
    <div className="cards-scroll-container flex-1 flex flex-col overflow-y-auto">
      {/* 1. MAPPING ENGINE */}
      <div className="section-box">
        <h2>1. Mapping Engine</h2>
        <p className="section-desc">
          Harness the mathematical truth of the cosmos. Route raw astrophysical data into core musical parameters.
        </p>
        <div className="mapping-grid">
          {/* PITCH CARD */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={pitch.enabled}
                  onChange={(e) => {
                    updatePitch({ enabled: e.target.checked });
                    if (e.target.checked && !drawersOpen.pitch) toggleDrawer('pitch');
                  }}
                />
                <span className="param-title">Pitch (Melody)</span>
              </label>
              <Tooltip
                physics="Maps scalar amplitude to logarithmic frequency spectrum."
                utility="Converts energy peaks into lead melodies and basslines."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: pitch.enabled ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {pitch.enabled ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Map data peaks to high notes and valleys to deep bass.</span>

            <div className={`param-drawer ${pitch.enabled || drawersOpen.pitch ? 'open' : ''}`}>
              <SliderRow
                label="Modulation Depth"
                value={pitch.depth}
                min={0}
                max={100}
                defaultValue={50}
                unit="%"
                onChange={(depth) => updatePitch({ depth })}
              />
              <SliderRow
                label="Octave"
                value={pitch.register}
                displayValue={`${pitch.register > 0 ? '+' : ''}${pitch.register} (${pitch.register === 0 ? 'Normal' : pitch.register > 0 ? 'High' : 'Sub'})`}
                min={-2}
                max={2}
                defaultValue={0}
                onChange={(register) => updatePitch({ register })}
              />
              <SliderRow
                label="Tune to Scale"
                value={pitch.snap}
                displayValue={`${pitch.snap}% (${pitch.snap === 0 ? 'Raw Drift' : pitch.snap === 100 ? 'Quantized' : 'Blended'})`}
                min={0}
                max={100}
                defaultValue={0}
                onChange={(snap) => updatePitch({ snap })}
              />
              <SliderRow
                label="Glide / Portamento"
                value={pitch.glide}
                min={0}
                max={200}
                step={5}
                defaultValue={0}
                unit=" ms"
                onChange={(glide) => updatePitch({ glide })}
              />
            </div>
          </div>

          {/* VELOCITY CARD */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={velocity.enabled}
                  onChange={(e) => {
                    updateVelocity({ enabled: e.target.checked });
                    if (e.target.checked && !drawersOpen.velocity) toggleDrawer('velocity');
                  }}
                />
                <span className="param-title">Velocity (Dynamics)</span>
              </label>
              <Tooltip
                physics="Translates kinetic particle flux into strike force & overtones."
                utility="Multi-mode engine for harmonic saturation, transient punch, or VCA expansion."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: velocity.enabled ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {velocity.enabled ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Shape strike force, harmonic overtones, and transient punch.</span>

            <div className={`param-drawer ${velocity.enabled || drawersOpen.velocity ? 'open' : ''}`}>
              <div className="slider-row">
                <div className="slider-meta"><span>Expression Mode</span></div>
                <select
                  value={velocity.mode}
                  onChange={(e) => updateVelocity({ mode: e.target.value })}
                  style={{ marginTop: '4px' }}
                >
                  <option value="saturation">Harmonic Saturation (Timbre Drive)</option>
                  <option value="transient">Transient Punch (Attack Edge)</option>
                  <option value="expander">VCA Expander (Dynamic Contrast)</option>
                </select>
              </div>
              <SliderRow
                label="Modulation Depth"
                value={velocity.depth}
                min={0}
                max={100}
                defaultValue={100}
                unit="%"
                onChange={(depth) => updateVelocity({ depth })}
              />
              <SliderRow
                label="Base Floor"
                value={velocity.floor}
                min={0}
                max={100}
                defaultValue={0}
                unit="%"
                onChange={(floor) => updateVelocity({ floor })}
              />
              <SliderRow
                label="Drive / Ratio"
                value={velocity.curve}
                displayValue={`${velocity.curve}% (${velocity.curve === 0 ? 'Linear' : velocity.curve > 0 ? 'Punch' : 'Compressed'})`}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(curve) => updateVelocity({ curve })}
              />
              <SliderRow
                label="Envelope Smoothing"
                value={velocity.smooth}
                min={0}
                max={500}
                step={5}
                defaultValue={0}
                unit=" ms"
                onChange={(smooth) => updateVelocity({ smooth })}
              />
            </div>
          </div>

          {/* FILTER CARD */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={filter.enabled}
                  onChange={(e) => {
                    updateFilter({ enabled: e.target.checked });
                    if (e.target.checked && !drawersOpen.filter) toggleDrawer('filter');
                  }}
                />
                <span className="param-title">Filter (Timbre)</span>
              </label>
              <Tooltip
                physics="Spectral cutoff frequency driven by electromagnetic density."
                utility="Opens up bright harmonics during high-energy space events."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: filter.enabled ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {filter.enabled ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Use the curve to organically open and close synth textures.</span>

            <div className={`param-drawer ${filter.enabled || drawersOpen.filter ? 'open' : ''}`}>
              <SliderRow
                label="Modulation Depth"
                value={filter.depth}
                min={0}
                max={100}
                defaultValue={100}
                unit="%"
                onChange={(depth) => updateFilter({ depth })}
              />
              <SliderRow
                label="Base Cutoff (Floor)"
                value={filter.cutoff}
                min={20}
                max={5000}
                step={10}
                defaultValue={200}
                unit=" Hz"
                onChange={(cutoff) => updateFilter({ cutoff })}
              />
              <SliderRow
                label="Resonance (Q)"
                value={filter.res}
                displayValue={(filter.res / 10).toFixed(1)}
                min={1}
                max={100}
                defaultValue={10}
                onChange={(res) => updateFilter({ res })}
              />
              <div className="slider-row">
                <div className="slider-meta"><span>Filter Mode</span></div>
                <select
                  value={filter.mode}
                  onChange={(e) => updateFilter({ mode: e.target.value })}
                  style={{ marginTop: '4px' }}
                >
                  <option value="lowpass">Lowpass (Classic Subtractive)</option>
                  <option value="highpass">Highpass (Thinning)</option>
                  <option value="bandpass">Bandpass (Wah/Vocal)</option>
                </select>
              </div>
            </div>
          </div>

          {/* ANALOG OVERDRIVE CARD */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={overdrive.enabled}
                  onChange={(e) => {
                    updateOverdrive({ enabled: e.target.checked });
                    if (e.target.checked && !drawersOpen.overdrive) toggleDrawer('overdrive');
                  }}
                />
                <span className="param-title">Analog Overdrive (Warmth)</span>
              </label>
              <Tooltip
                physics="Asymmetric soft-clipping waveshaper with tone filters."
                utility="Adds tape warmth, low-mid saturation bloom, and creamy analog drive."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: overdrive.enabled ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {overdrive.enabled ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Create saturation haze or tube preamp drive without digital harshness.</span>

            <div className={`param-drawer ${overdrive.enabled || drawersOpen.overdrive ? 'open' : ''}`}>
              <SliderRow
                label="Drive Amount"
                value={overdrive.drive}
                min={0}
                max={100}
                defaultValue={50}
                unit="%"
                onChange={(drive) => updateOverdrive({ drive })}
              />
              <SliderRow
                label="Mid Focus Sweep"
                value={overdrive.tone}
                min={300}
                max={2500}
                step={50}
                defaultValue={800}
                unit=" Hz"
                onChange={(tone) => updateOverdrive({ tone })}
              />
              <SliderRow
                label="Harmonic Warmth (Even Order)"
                value={overdrive.warmth}
                min={0}
                max={20}
                defaultValue={5}
                unit="%"
                onChange={(warmth) => updateOverdrive({ warmth })}
              />
              <SliderRow
                label="Dry / Wet Mix"
                value={overdrive.mix}
                min={0}
                max={100}
                defaultValue={50}
                unit="%"
                onChange={(mix) => updateOverdrive({ mix })}
              />
            </div>
          </div>

          {/* 5-BAND GRAPHIC EQ CARD */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={eq.enabled}
                  onChange={(e) => {
                    setEqEnabled(e.target.checked);
                    if (e.target.checked && !drawersOpen.eq) toggleDrawer('eq');
                  }}
                />
                <span className="param-title">5-Band Graphic EQ</span>
              </label>
              <Tooltip
                physics="Cascaded analog topology filter array."
                utility="Precision tonal shaping placed safely inside global HPF/LPF boundaries."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: eq.enabled ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {eq.enabled ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Shape the core output tone before it enters the spatial rack.</span>

            <div className={`param-drawer ${eq.enabled || drawersOpen.eq ? 'open' : ''}`}>
              <div className="slider-row">
                <div className="slider-meta"><span>Analog Topology Selector</span></div>
                <select
                  value={eq.topology}
                  onChange={(e) => setEqTopology(e.target.value)}
                  style={{ marginTop: '4px' }}
                >
                  <option value="api">American 560 (Proportional Q)</option>
                  <option value="baxandall">Bax Active Broad (Smooth Curve)</option>
                  <option value="pultec">Pulse Mid-Passive (Asymmetric Q)</option>
                </select>
              </div>

              <div
                className="eq-container"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '8px',
                  marginTop: '12px',
                  height: '140px',
                  padding: '10px',
                  background: 'rgba(0,0,0,0.2)',
                  borderRadius: '6px'
                }}
              >
                {['60', '250', '1K', '4K', '12K'].map((freq, idx) => (
                  <div
                    key={freq}
                    className="eq-band"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      flex: 1,
                      height: '100%'
                    }}
                  >
                    <input
                      type="range"
                      className="eq-fader"
                      min="-12"
                      max="12"
                      step="0.1"
                      value={eq.bands[idx]}
                      onChange={(e) => updateEqBand(idx, e.target.value)}
                      style={{
                        writingMode: 'vertical-lr',
                        direction: 'rtl',
                        height: '100px',
                        cursor: 'pointer'
                      }}
                    />
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                      {freq}
                    </span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--accent)', fontWeight: 600 }}>
                      {eq.bands[idx]}dB
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* PAN CARD */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={pan.enabled}
                  onChange={(e) => {
                    updatePan({ enabled: e.target.checked });
                    if (e.target.checked && !drawersOpen.pan) toggleDrawer('pan');
                  }}
                />
                <span className="param-title">Pan (Trajectory)</span>
              </label>
              <Tooltip
                physics="Spatial positioning vector based on flux curves."
                utility="Steers audio movement across stereo speakers in real time."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: pan.enabled ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {pan.enabled ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Steer celestial movement across the stereo field.</span>

            <div className={`param-drawer ${pan.enabled || drawersOpen.pan ? 'open' : ''}`}>
              <SliderRow
                label="Modulation Depth"
                value={pan.depth}
                min={0}
                max={100}
                defaultValue={100}
                unit="%"
                onChange={(depth) => updatePan({ depth })}
              />
              <SliderRow
                label="Center Offset"
                value={pan.offset}
                displayValue={`${pan.offset}% (${pan.offset === 0 ? 'Center' : pan.offset < 0 ? 'Left' : 'Right'})`}
                min={-100}
                max={100}
                defaultValue={0}
                onChange={(offset) => updatePan({ offset })}
              />
              <div className="slider-row">
                <div className="slider-meta"><span>Trajectory Mode</span></div>
                <select
                  value={pan.mode}
                  onChange={(e) => updatePan({ mode: e.target.value })}
                  style={{ marginTop: '4px' }}
                >
                  <option value="transit">Transit Sweep (Left ➔ Right)</option>
                  <option value="orbit">Cosmic Orbit (L ↔ R Pendulum)</option>
                  <option value="data">Dynamic Flux (Modulated by Data)</option>
                </select>
              </div>
            </div>
          </div>

          {/* DENSITY CARD */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={density.enabled}
                  onChange={(e) => {
                    updateDensity({ enabled: e.target.checked });
                    if (e.target.checked && !drawersOpen.density) toggleDrawer('density');
                  }}
                />
                <span className="param-title">Density (Rhythm)</span>
              </label>
              <Tooltip
                physics="Time-subdivision ratcheting scaled to plasma turbulence."
                utility="Converts data spikes into rapid note rolls and arpeggios."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: density.enabled ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {density.enabled ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Turn turbulent data clusters into rapid-fire arpeggios.</span>

            <div className={`param-drawer ${density.enabled || drawersOpen.density ? 'open' : ''}`}>
              <SliderRow
                label="Modulation Depth (Ratchet)"
                value={density.depth}
                min={0}
                max={100}
                defaultValue={75}
                unit="%"
                onChange={(depth) => updateDensity({ depth })}
              />
              <div className="slider-row">
                <div className="slider-meta"><span>Base Grid</span></div>
                <select
                  value={density.grid}
                  onChange={(e) => updateDensity({ grid: Number(e.target.value) })}
                  style={{ marginTop: '4px' }}
                >
                  <option value={4}>1/4 Note (Beat Pulse)</option>
                  <option value={8}>1/8 Note (Groove)</option>
                  <option value={16}>1/16 Note (Fast Step)</option>
                  <option value={32}>1/32 Note (Roll)</option>
                </select>
              </div>
              <SliderRow
                label="Gate Length"
                value={density.gate}
                min={10}
                max={95}
                defaultValue={50}
                unit="%"
                onChange={(gate) => updateDensity({ gate })}
              />
              <SliderRow
                label="Activity Threshold"
                value={density.thresh}
                min={0}
                max={90}
                defaultValue={20}
                unit="%"
                onChange={(thresh) => updateDensity({ thresh })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. DATA SCULPTING */}
      <div className="section-box">
        <h2>2. Data Sculpting</h2>
        <p className="section-desc">
          Refine raw forces to fit your production. Smooth harsh data spikes into sweeping ambient curves, invert values for rhythmic ducking, and time-stretch celestial events.
        </p>
        <div className="mapping-grid">
          {/* SLEW LIMITING */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={sculpt.slewEnabled}
                  onChange={(e) => {
                    updateSculpt({ slewEnabled: e.target.checked });
                    if (e.target.checked && !drawersOpen.slew) toggleDrawer('slew');
                  }}
                />
                <span className="param-title">Slew Limiting</span>
              </label>
              <Tooltip
                physics="Exponential smoothing integrator on raw values."
                utility="Rounds off jagged noise spikes into ambient swells."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: sculpt.slewEnabled ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {sculpt.slewEnabled ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Smooth out jagged numbers for creeping, ambient swells.</span>

            <div className={`param-drawer ${sculpt.slewEnabled || drawersOpen.slew ? 'open' : ''}`}>
              <SliderRow
                label="Attack Smoothing"
                value={sculpt.slewAttack}
                min={0}
                max={2000}
                step={10}
                defaultValue={100}
                unit=" ms"
                onChange={(slewAttack) => updateSculpt({ slewAttack })}
              />
              <SliderRow
                label="Decay Smoothing"
                value={sculpt.slewDecay}
                min={0}
                max={4000}
                step={10}
                defaultValue={500}
                unit=" ms"
                onChange={(slewDecay) => updateSculpt({ slewDecay })}
              />
            </div>
          </div>

          {/* INVERT CURVE */}
          <div className="param-card">
            <div className="param-card-header">
              <label className="param-title-group">
                <input
                  type="checkbox"
                  checked={sculpt.invert}
                  onChange={(e) => updateSculpt({ invert: e.target.checked })}
                />
                <span className="param-title">Invert Curve</span>
              </label>
              <Tooltip
                physics="Polarity inversion (1.0 - x) of normalized stream."
                utility="Flips light-curve transits into sidechain volume ducking."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: sculpt.invert ? 'var(--accent)' : 'var(--text-muted)',
                  marginLeft: 'auto'
                }}
              >
                {sculpt.invert ? 'Active' : 'Off'}
              </span>
            </div>
            <span className="param-desc">Flip data upside-down to create rhythmic ducking effects.</span>
          </div>

          {/* TIME STRETCH (PHRASE LENGTH) */}
          <div className="param-card" style={{ gridColumn: 'span 2' }}>
            <div className="param-card-header">
              <div className="param-title-group">
                <span className="param-title">⏱️ Time Stretch (Phrase Length)</span>
              </div>
              <Tooltip
                physics="Temporal dilation scaling cosmological events across bar measures."
                utility="Locks multi-day flares or orbital periods to DAW timeline grids."
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--accent)',
                  fontWeight: 700,
                  marginLeft: 'auto'
                }}
              >
                {totalBars} Bar ({phraseDurationSec}s)
              </span>
            </div>
            <span className="param-desc" style={{ marginLeft: 0 }}>
              Scale macroeconomic cosmic evolution across your DAW's musical timeline.
            </span>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '6px' }}>
              <div className="slider-row">
                <div className="slider-meta"><span>Timeline Scale</span></div>
                <select
                  value={totalBars}
                  onChange={(e) => setTotalBars(e.target.value)}
                  style={{ marginTop: '4px' }}
                >
                  <option value="0.5">1/2 Bar (2 Beats - Stutter Riser)</option>
                  <option value="1">1 Bar (4 Beats - Standard Loop)</option>
                  <option value="2">2 Bars (8 Beats - Half Phrase)</option>
                  <option value="4">4 Bars (16 Beats - Full Phrase)</option>
                  <option value="8">8 Bars (32 Beats - Section Build)</option>
                  <option value="16">16 Bars (64 Beats - Epic Arc)</option>
                </select>
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span>Total Phrase Duration</span>
                  <span className="val-badge">{phraseDurationSec} s</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.4, marginTop: '8px' }}>
                  Controls preview cycle duration, real-time playhead sweep, and full-length multi-bar MIDI export.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

