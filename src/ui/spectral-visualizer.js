import { getStockSamples } from '../data/telemetryLoader.js';
import { useAppStore } from '../store/useAppStore.js';

const SPEC_COL_WIDTH = 2;
const SPEC_BINS = 128;

/**
 * Seconds between the AudioContext clock and what the speaker is actually emitting.
 * outputLatency (device/OS) + baseLatency (render quantum) are both optional: missing,
 * non-finite or negative values contribute 0 so the playhead degrades to the raw clock.
 */
export const getOutputLatencySec = (audioCtx) => {
  const pick = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  return pick(audioCtx?.outputLatency) + pick(audioCtx?.baseLatency);
};

/**
 * Normalized playhead ratio (0..1) for a looping phrase, latency-compensated and never negative.
 * Returns 0 for any non-finite elapsed time or non-positive duration.
 */
export const computePlayheadRatio = ({ currentTime, playStartTime, duration, audioCtx }) => {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  const rawElapsed = Number(currentTime) - Number(playStartTime);
  const compensated = (Number.isFinite(rawElapsed) ? rawElapsed : 0) - getOutputLatencySec(audioCtx);
  const clamped = Number.isFinite(compensated) ? Math.max(0, compensated) : 0;
  const ratio = (clamped % duration) / duration;
  return Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
};

// Min-max normalises raw track datapoints to 0..1 for the instant analytical preview envelope.
const normalizeDatapoints = (points) => {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const v = Number(points[i]);
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = hi - lo || 1;
  const out = new Float32Array(points.length);
  for (let i = 0; i < points.length; i++) out[i] = (Number(points[i]) - lo) / span;
  return out;
};

export class SpectralVisualizer {
  constructor(canvas, synth) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.synth = synth;
    this.mode = 'timeline'; // 'timeline' | 'spectrum' | 'spectrogram'
    this.animId = null;
    this.accentColor = '#00e5ff';
    this.trackId = null; // single-track lock: always the selected track
    this.analyserSource = 'track'; // 'track' | 'master' (FFT / Spectrogram only)

    // Cached waveform peaks (min/max per pixel column), rebuilt only on buffer/version/width change
    this._peaks = null;
    this._peakWidth = 0;
    this._peakBuffer = null;
    this._peakVersion = -1;
    this._peakTrackId = null;
    this._peakStamp = 0;

    // Offscreen static peak layer (blitted every frame)
    this._peakLayer = null;
    this._peakLayerCtx = null;
    this._peakLayerKey = '';

    // Reusable analyser buffer
    this._freqData = null;

    // Spectrogram offscreen scroll surface + reusable column image
    this._specCanvas = null;
    this._specCtx = null;
    this._specColumn = null;
    this._specLut = SpectralVisualizer._buildSpectrogramLut();
    this._listening = false;
    this._scrubRatio = null;

    this.resize = this.resize.bind(this);
    this.render = this.render.bind(this);
    this.resize();
  }

  static _buildSpectrogramLut() {
    // 256 entries of RGB, matching hsl(190 + val*0.4, 100%, val*0.25%)
    const lut = new Uint8ClampedArray(256 * 3);
    for (let v = 0; v < 256; v++) {
      const hue = (190 + v * 0.4) % 360;
      const l = (v * 0.25) / 100;
      const a = Math.min(l, 1 - l); // saturation = 1
      const f = (n) => {
        const k = (n + hue / 30) % 12;
        return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      };
      lut[v * 3] = Math.round(f(0) * 255);
      lut[v * 3 + 1] = Math.round(f(8) * 255);
      lut[v * 3 + 2] = Math.round(f(4) * 255);
    }
    return lut;
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'off') {
      // Cancel any scheduled frame immediately
      if (this.animId) {
        cancelAnimationFrame(this.animId);
        this.animId = null;
      }
      return;
    }
    // Resume the loop when leaving OFF
    if (this.canvas && this.ctx && this.synth && !this.animId && this._listening) {
      this.render();
    }
  }

  setSource(trackId) {
    if (this.trackId !== trackId) {
      this.trackId = trackId;
      this._peakBuffer = null; // force peak rebuild for the new track
      this._peakLayerKey = ''; // force offscreen static peak layer repaint for the new track
    }
    this._resetSpectrogram();
  }

  setAnalyserSource(source) {
    const next = source === 'master' ? 'master' : 'track';
    if (this.analyserSource !== next) {
      this.analyserSource = next;
      this._resetSpectrogram();
    }
  }

  // 'master' reads the master bus analyser; 'track' reads the selected track's isolated tap
  _getAnalyser() {
    return this.analyserSource === 'master'
      ? this.synth.getAnalyser('mix')
      : this.synth.getAnalyser('track', this.trackId);
  }

  /** Pin the playhead needle to a normalized 0..1 ratio; null / non-finite releases it. */
  setScrubRatio(ratio) {
    this._scrubRatio = typeof ratio === 'number' && Number.isFinite(ratio)
      ? Math.max(0, Math.min(1, ratio))
      : null;
  }

  setAccentColor(color) {
    this.accentColor = color || '#00e5ff';
  }

  _resetSpectrogram() {
    if (this._specCtx && this._specCanvas) {
      this._specCtx.clearRect(0, 0, this._specCanvas.width, this._specCanvas.height);
    }
  }

  /** Device-pixel ratio used for the backing store; 1 when unavailable (jsdom / SSR). */
  _dpr() {
    const dpr = typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0
      ? window.devicePixelRatio
      : 1;
    return dpr;
  }

  resize() {
    if (!this.canvas) return;
    // Layout size in CSS pixels (drawing code always works in CSS pixels; the context is scaled by dpr below)
    const cssW = this.canvas.clientWidth || 500;
    const cssH = this.canvas.clientHeight || 180;
    const dpr = this._dpr();
    // Backing store in device pixels so 1px strokes stay razor-sharp on HiDPI and stretched desktop widths
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    if (this.ctx) this.ctx.setTransform(w / cssW, 0, 0, h / cssH, 0, 0);
    this._cssW = cssW;
    this._cssH = cssH;
    this._dprScale = dpr;

    // Reallocate width/height-dependent caches only when the size really changes (CSS-pixel columns)
    if (this._peakWidth !== cssW) {
      this._peaks = new Float32Array(cssW * 2);
      this._peakWidth = cssW;
      this._peakBuffer = null;
    }
    if (!this._specCanvas) this._specCanvas = document.createElement('canvas');
    if (this._specCanvas.width !== w || this._specCanvas.height !== h) {
      this._specCanvas.width = w;
      this._specCanvas.height = h;
      this._specCtx = this._specCanvas.getContext('2d');
      this._specColumn = this._specCtx.createImageData(SPEC_COL_WIDTH, h);
    }
  }

  start() {
    this.stop();
    if (!this._listening) {
      window.addEventListener('resize', this.resize);
      this._listening = true;
    }
    this.resize();
    if (!this._resizeObserver && typeof ResizeObserver !== 'undefined' && this.canvas) {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.canvas);
    }
    this.render();
  }

  stop() {
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    if (this._listening) {
      window.removeEventListener('resize', this.resize);
      this._listening = false;
    }
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  render() {
    if (!this.canvas || !this.ctx || !this.synth) return;
    if (this.mode === 'off') {
      // VIZ OFF: no canvas work, no analyser polling, no rAF loop
      this.animId = null;
      return;
    }
    this.resize(); // sync backing store to the rendered CSS box before every frame
    // Drawing coordinates are CSS pixels; the context transform maps them onto the device-pixel backing store
    const w = this._cssW;
    const h = this._cssH;
    const ctx = this.ctx;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    if (this.mode === 'timeline') {
      this.drawWaveform(ctx, w, h);
    } else if (this.mode === 'spectrum') {
      this.drawSpectrum(ctx, w, h);
    } else if (this.mode === 'spectrogram') {
      this.drawSpectrogram(ctx, w, h);
    }

    this.animId = requestAnimationFrame(this.render);
  }

  /** Live time-domain oscilloscope of the summed master bus (Master Amber). */
  drawMasterScope(ctx, w, h) {
    const analyser = this.synth?.getAnalyser?.('mix');
    const cy = h * 0.5;

    // 1. Faint reference gridlines: +/-6 dB (50% amplitude) and 0 dB center
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.25);
    ctx.lineTo(w, h * 0.25);
    ctx.moveTo(0, h * 0.75);
    ctx.lineTo(w, h * 0.75);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();

    // 2. Live trace (no analyser / silence => resting center line at y = h / 2)
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffb020'; // Master Amber
    ctx.shadowColor = 'rgba(255, 176, 32, 0.4)';
    ctx.shadowBlur = 6;

    if (!analyser) {
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const bufferLength = analyser.fftSize || 2048;
    if (!this._timeData || this._timeData.length !== bufferLength) {
      this._timeData = new Uint8Array(bufferLength);
    }
    analyser.getByteTimeDomainData(this._timeData);

    const sliceWidth = w / bufferLength;
    let x = 0;
    for (let i = 0; i < bufferLength; i++) {
      const v = this._timeData[i] / 128.0; // 0..2 (1.0 = center)
      const y = (1 - (v - 1)) * (h / 2); // 128 -> cy, 255 -> 0, 0 -> h
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += sliceWidth;
    }
    ctx.stroke();
    ctx.restore();
  }

  drawWaveform(ctx, w, h) {
    if (this.analyserSource === 'master') {
      this.drawMasterScope(ctx, w, h);
      return;
    }
    this._ensurePeaks(w);
    const peaks = this._peaks;

    // Live CV deformation (gates, chops, sweeps) when the track has active CV + targets
    const cv = peaks && this._peakBuffer ? this._getActiveCv() : null;
    if (cv) {
      this._drawDeformedPeaks(ctx, w, h, cv);
    } else if (peaks && this._peakBuffer) {
      // Static peak layer: rendered once into an offscreen canvas, then blitted every frame
      this._ensurePeakLayer(w, h);
      if (this._peakLayer) ctx.drawImage(this._peakLayer, 0, 0, w, h);
    }

    // Playhead is independent of peak state (never blocked by early returns)
    const synth = this.synth;
    if (this._scrubRatio !== null && this._scrubRatio !== undefined) {
      // Scrub override: needle tracks the cursor whether transport is playing or stopped
      const sx = Math.round(Math.max(0, Math.min(1, this._scrubRatio)) * w) + 0.5;
      this._drawPlayhead(ctx, sx, h);
    } else if (synth && synth.isPlaying && synth.audioCtx) {
      const duration = this.synth.phraseDurationSec || (this.synth.barDuration * (this.synth.totalBars || 1)) || 4;
      const ratio = computePlayheadRatio({
        currentTime: synth.audioCtx.currentTime,
        playStartTime: synth.playStartTime,
        duration,
        audioCtx: synth.audioCtx
      });
      const playheadX = Math.round(ratio * w) + 0.5;
      if (Number.isFinite(playheadX)) this._drawPlayhead(ctx, playheadX, h);
    }
  }

  /**
   * Resolves the live CV buffer + effective depth (-1..1) of the active track, or null when
   * no CV source with an unmuted target is running (static peak layer is used instead).
   * Returns null immediately when rackBypassed (RAW) to strip CV deformation overlays.
   */
  _getActiveCv() {
    const synth = this.synth;
    // RAW mode: no CV deformation overlay
    if (synth?._lastGlobalConfig?.rackBypassed === true) return null;
    const voice = synth?.trackVoices?.get?.(this.trackId);
    const activeMod = voice?.modNodes;
    const cvBySource = activeMod?.cvBySource;
    if (!cvBySource || Object.keys(cvBySource).length === 0) return null;

    const track = typeof synth._getModTrack === 'function' ? synth._getModTrack(voice.trackId) : null;
    const matrix = track?.modulationMatrix;
    const order = ['telemetry', 'lfo1', 'lfo2', 'macro'];
    for (let s = 0; s < order.length; s++) {
      const id = order[s];
      const src = cvBySource[id];
      const data = src?.buffer?.getChannelData?.(0);
      const targets = matrix?.[id]?.targets;
      if (!data || !data.length || !Array.isArray(targets)) continue;
      const live = targets.filter((t) => t && !t.muted && (Number(t.depth) || 0) !== 0);
      if (live.length === 0) continue;
      const polarity = matrix[id].polarity === 'invert' ? -1 : 1;
      const avg = live.reduce((a, t) => a + (Number(t.depth) || 0), 0) / live.length;
      const depth = Math.max(-1, Math.min(1, (polarity * avg) / 100));
      return { data, depth };
    }
    return null;
  }

  /** Draws min/max peak columns scaled per-column by (1 + cv * depth * 0.65). */
  _drawDeformedPeaks(ctx, w, h, cv) {
    const peaks = this._peaks;
    const { data, depth } = cv;
    const gain = 1.5;
    const midY = h * 0.5;
    const halfAmp = (h * 0.5) - 6;
    const cols = Math.min(w, this._peakWidth);

    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 1;
    ctx.shadowColor = this.accentColor;
    ctx.shadowBlur = 2;
    for (let i = 0; i < cols; i++) {
      const cvSample = data[Math.min(data.length - 1, Math.floor((i / w) * data.length))] ?? 0;
      const deformation = Math.max(0, 1 + (cvSample * depth * 0.65));
      const peakMin = Math.max(-1, Math.min(1, peaks[i * 2] * gain));
      const peakMax = Math.max(-1, Math.min(1, peaks[i * 2 + 1] * gain));
      const yMin = midY - (peakMax * halfAmp * deformation);
      const yMax = midY - (peakMin * halfAmp * deformation);
      const x = i + 0.5;
      ctx.moveTo(x, Math.max(6, Math.min(h - 6, yMin)));
      ctx.lineTo(x, Math.max(6, Math.min(h - 6, yMax)));
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Luminous 2px needle: white core with a subtle accent glow. */
  _drawPlayhead(ctx, x, h) {
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.shadowColor = this.accentColor;
    ctx.shadowBlur = 4;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  /**
   * Re-renders the static peak lines into the offscreen layer only when
   * (_peakVersion, _peakTrackId, w, h, accentColor, rackBypassed) or the peak data changed.
   */
  _ensurePeakLayer(w, h) {
    const rackBypassed = this.synth?._lastGlobalConfig?.rackBypassed === true;
    const key = `${this._peakVersion}|${this._peakTrackId}|${w}|${h}|${this._dprScale}|${this.accentColor}|${this._peakStamp}|${rackBypassed}`;
    if (this._peakLayer && this._peakLayerKey === key) return;

    if (!this._peakLayer) {
      this._peakLayer = document.createElement('canvas');
      this._peakLayerCtx = this._peakLayer.getContext('2d');
    }
    // Offscreen layer is device-pixel sized, drawn in CSS-pixel coordinates via the same scale as the main canvas
    const dpr = this._dprScale || 1;
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    if (this._peakLayer.width !== pw) this._peakLayer.width = pw;
    if (this._peakLayer.height !== ph) this._peakLayer.height = ph;

    const lc = this._peakLayerCtx;
    const peaks = this._peaks;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.clearRect(0, 0, pw, ph);
    lc.setTransform(pw / w, 0, 0, ph / h, 0, 0);
    lc.beginPath();
    lc.strokeStyle = this.accentColor;
    lc.lineWidth = 1;
    lc.shadowColor = this.accentColor;
    lc.shadowBlur = 2;

    const gain = 1.5;
    const midY = h * 0.5;
    const halfAmp = (h * 0.5) - 6;
    const cols = Math.min(w, this._peakWidth);
    for (let i = 0; i < cols; i++) {
      const sMin = Math.max(-1, Math.min(1, peaks[i * 2] * gain));
      const sMax = Math.max(-1, Math.min(1, peaks[i * 2 + 1] * gain));
      // Snap each column to the nearest device pixel centre so a 1px stroke lands on whole device pixels
      const x = (Math.floor(i * dpr) + 0.5) / dpr;
      lc.moveTo(x, midY - sMin * halfAmp);
      lc.lineTo(x, midY - sMax * halfAmp);
    }
    lc.stroke();
    lc.shadowBlur = 0;
    this._peakLayerKey = key;
  }

  /**
   * Instant analytical preview source: the newly loaded track's own datapoints (stock targets carry
   * them in track state), else its render-state custom samples, else the stock registry envelope.
   * Read synchronously, so a preset switch paints before the PCM regenerates.
   */
  _previewSamples(track, renderState, dataType) {
    if (track && Array.isArray(track.datapoints) && track.datapoints.length > 1) {
      return normalizeDatapoints(track.datapoints);
    }
    if (renderState && renderState.customSamples && renderState.customSamples.length > 1 && renderState.currentDataType === dataType) {
      return renderState.customSamples;
    }
    return getStockSamples(dataType);
  }

  /**
   * Rebuilds min/max peak columns only when the track, the PCM buffer, the engine waveform
   * version or the canvas width changed. Never allocates per frame.
   */
  _ensurePeaks(w) {
    if (!this._peaks || this._peakWidth !== w) {
      this._peaks = new Float32Array(w * 2);
      this._peakWidth = w;
      this._peakBuffer = null;
    }
    const synth = this.synth;
    const voice = synth.trackVoices && synth.trackVoices.get(this.trackId);
    const audioBuffer = voice && voice.buffer;
    const version = synth.waveformVersion || 0;

    if (
      audioBuffer &&
      this._peakBuffer &&
      this._peakAudioBuffer === audioBuffer &&
      this._peakVersion === version &&
      this._peakTrackId === this.trackId
    ) {
      return;
    }
    if (synth._presetPreviewActive && this._peakBuffer) {
      // Atomic preset switch: hold the last committed waveform frame (no placeholder, no intermediate paint).
      return;
    }
    if (!audioBuffer || synth._presetPreviewActive) {
      // Analytical preview: voice.buffer is not hydrated yet, or a preset switch is regenerating PCM.
      // Paint the newly loaded track's own envelope (or a subtle centerline) instead of stale PCM.
      const st0 = synth._renderStates && synth._renderStates.get(this.trackId);
      const track0 = (useAppStore.getState().tracks || []).find((tr) => tr.id === this.trackId);
      const dt0 = String((track0 && track0.dataType) || (st0 && st0.currentDataType) || '');
      const samples = this._previewSamples(track0, st0, dt0);
      const fallbackKey = `${this.trackId}|${dt0}|${w}|${version}|${audioBuffer ? 'preview' : 'raw'}`;
      if (this._fallbackKey === fallbackKey && this._peakBuffer) return;
      const fp = this._peaks;
      if (samples && samples.length > 1) {
        const last = samples.length - 1;
        for (let i = 0; i < w; i++) {
          const lo = Math.floor((i / w) * samples.length);
          const hi = Math.max(lo, Math.min(last, Math.floor(((i + 1) / w) * samples.length) - 1));
          let env = 0;
          for (let j = lo; j <= hi; j++) if (samples[j] > env) env = samples[j];
          const g = 0.08 + 0.92 * Math.max(0, Math.min(1, env));
          fp[i * 2] = -g;
          fp[i * 2 + 1] = g;
        }
      } else {
        for (let i = 0; i < w; i++) {
          fp[i * 2] = -0.02;
          fp[i * 2 + 1] = 0.02;
        }
      }
      this._fallbackKey = fallbackKey;
      this._peakBuffer = fp; // truthy sentinel so drawWaveform blits the layer
      this._peakAudioBuffer = null;
      this._peakVersion = version;
      this._peakTrackId = this.trackId;
      this._peakStamp = (this._peakStamp || 0) + 1;
      return;
    }
    this._fallbackKey = null;

    const data = audioBuffer.getChannelData(0); // direct pointer, no copy
    const dataSize = data.length;
    const peaks = this._peaks;
    const step = Math.max(1, Math.floor(dataSize / w));
    for (let i = 0; i < w; i++) {
      let min = 1, max = -1;
      const offset = i * step;
      const end = Math.min(dataSize, offset + step);
      for (let j = offset; j < end; j++) {
        const val = data[j];
        if (val < min) min = val;
        if (val > max) max = val;
      }
      if (min > max) { min = 0; max = 0; }
      peaks[i * 2] = min;
      peaks[i * 2 + 1] = max;
    }
    this._peakBuffer = data;
    this._peakStamp = (this._peakStamp || 0) + 1; // invalidates the offscreen peak layer
    this._peakAudioBuffer = audioBuffer;
    this._peakVersion = version;
    this._peakTrackId = this.trackId;
  }

  drawSpectrum(ctx, w, h) {
    const analyser = this._getAnalyser();
    if (!analyser) return;

    const bufferLength = analyser.frequencyBinCount;
    if (!this._freqData || this._freqData.length !== bufferLength) {
      this._freqData = new Uint8Array(bufferLength);
    }
    const dataArray = this._freqData;
    analyser.getByteFrequencyData(dataArray);

    ctx.fillStyle = this.accentColor;
    const barWidth = (w / bufferLength) * 2.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const barHeight = Math.min(h, Math.pow(dataArray[i] / 255, 1.4) * 1.6 * h);
      ctx.fillRect(x, h - barHeight, barWidth, barHeight);
      x += barWidth + 1;
      if (x > w) break;
    }
  }

  drawSpectrogram(ctx, w, h) {
    const analyser = this._getAnalyser();
    if (!analyser || !this._specCtx || !this._specColumn) return;

    const bufferLength = analyser.frequencyBinCount;
    if (!this._freqData || this._freqData.length !== bufferLength) {
      this._freqData = new Uint8Array(bufferLength);
    }
    const dataArray = this._freqData;
    analyser.getByteFrequencyData(dataArray);

    const sc = this._specCtx;
    const sw = this._specCanvas.width;
    const sh = this._specCanvas.height;

    // Scroll the offscreen surface left by one column strip (self-copy, no allocations)
    sc.globalCompositeOperation = 'copy';
    sc.drawImage(this._specCanvas, -SPEC_COL_WIDTH, 0);
    sc.globalCompositeOperation = 'source-over';

    // Fill the reusable column ImageData from the first SPEC_BINS bins via the color LUT
    const px = this._specColumn.data;
    const lut = this._specLut;
    const bins = Math.min(SPEC_BINS, bufferLength);
    for (let y = 0; y < sh; y++) {
      const bin = Math.min(bins - 1, Math.floor(((sh - 1 - y) / sh) * bins));
      const val = Math.min(255, (dataArray[bin] * 1.5) | 0);
      const l = val * 3;
      for (let c = 0; c < SPEC_COL_WIDTH; c++) {
        const o = (y * SPEC_COL_WIDTH + c) * 4;
        px[o] = lut[l];
        px[o + 1] = lut[l + 1];
        px[o + 2] = lut[l + 2];
        px[o + 3] = 255;
      }
    }
    sc.putImageData(this._specColumn, sw - SPEC_COL_WIDTH, 0);

    ctx.drawImage(this._specCanvas, 0, 0, w, h);
  }
}
