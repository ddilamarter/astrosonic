const SPEC_COL_WIDTH = 2;
const SPEC_BINS = 128;

export class SpectralVisualizer {
  constructor(canvas, synth) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.synth = synth;
    this.mode = 'timeline'; // 'timeline' | 'spectrum' | 'spectrogram'
    this.animId = null;
    this.accentColor = '#00e5ff';
    this.trackId = null; // single-track lock: always the selected track

    // Cached waveform peaks (min/max per pixel column), rebuilt only on buffer/version/width change
    this._peaks = null;
    this._peakWidth = 0;
    this._peakBuffer = null;
    this._peakVersion = -1;
    this._peakTrackId = null;

    // Reusable analyser buffer
    this._freqData = null;

    // Spectrogram offscreen scroll surface + reusable column image
    this._specCanvas = null;
    this._specCtx = null;
    this._specColumn = null;
    this._specLut = SpectralVisualizer._buildSpectrogramLut();
    this._listening = false;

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
  }

  setSource(trackId) {
    if (this.trackId !== trackId) {
      this.trackId = trackId;
      this._peakBuffer = null; // force peak rebuild for the new track
    }
    this._resetSpectrogram();
  }

  setAccentColor(color) {
    this.accentColor = color || '#00e5ff';
  }

  _resetSpectrogram() {
    if (this._specCtx && this._specCanvas) {
      this._specCtx.clearRect(0, 0, this._specCanvas.width, this._specCanvas.height);
    }
  }

  resize() {
    if (!this.canvas) return;
    const w = this.canvas.offsetWidth || 500;
    const h = this.canvas.offsetHeight || 180;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;

    // Reallocate width/height-dependent caches only when the size really changes
    if (this._peakWidth !== w) {
      this._peaks = new Float32Array(w * 2);
      this._peakWidth = w;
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
  }

  render() {
    if (!this.canvas || !this.ctx || !this.synth) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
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

  drawWaveform(ctx, w, h) {
    this._ensurePeaks(w);
    const peaks = this._peaks;
    if (!peaks || !this._peakBuffer) return;

    ctx.beginPath();
    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 1;
    ctx.shadowColor = this.accentColor;
    ctx.shadowBlur = 2;

    const gain = 1.5;
    const cols = Math.min(w, this._peakWidth);
    for (let i = 0; i < cols; i++) {
      const sMin = Math.max(-1, Math.min(1, peaks[i * 2] * gain));
      const sMax = Math.max(-1, Math.min(1, peaks[i * 2 + 1] * gain));
      const x = Math.floor(i) + 0.5;
      ctx.moveTo(x, (1 - (sMin + 1) / 2) * h);
      ctx.lineTo(x, (1 - (sMax + 1) / 2) * h);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Live Playhead Indicator
    if (this.synth.isPlaying && this.synth.audioCtx && this.synth.barDuration > 0) {
      const elapsed = (this.synth.audioCtx.currentTime - this.synth.playStartTime) % this.synth.barDuration;
      const playheadX = (elapsed / this.synth.barDuration) * w;

      ctx.beginPath();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, h);
      ctx.stroke();
    }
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
    if (!audioBuffer) {
      this._peakBuffer = null;
      this._peakAudioBuffer = null;
      return;
    }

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
    this._peakAudioBuffer = audioBuffer;
    this._peakVersion = version;
    this._peakTrackId = this.trackId;
  }

  drawSpectrum(ctx, w, h) {
    const analyser = this.synth.getAnalyser('track', this.trackId);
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
    const analyser = this.synth.getAnalyser('track', this.trackId);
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

    ctx.drawImage(this._specCanvas, 0, 0);
  }
}
