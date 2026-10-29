export class SpectralVisualizer {
  constructor(canvas, synth) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.synth = synth;
    this.mode = 'timeline'; // 'timeline' | 'spectrum' | 'spectrogram'
    this.animId = null;
    this.spectrogramHistory = [];
    this.accentColor = '#00e5ff';

    this.resize = this.resize.bind(this);
    this.render = this.render.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  setMode(mode) {
    this.mode = mode;
  }

  setAccentColor(color) {
    this.accentColor = color;
  }

  resize() {
    if (!this.canvas) return;
    this.canvas.width = this.canvas.offsetWidth || 500;
    this.canvas.height = this.canvas.offsetHeight || 180;
  }

  start() {
    this.stop();
    this.render();
  }

  stop() {
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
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
    const data = this.synth.audioData;
    const dataSize = this.synth.audioDataSize;
    if (!data || dataSize === 0) return;

    ctx.beginPath();
    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 1.5;

    const step = Math.max(1, Math.floor(dataSize / w));
    for (let i = 0; i < w; i++) {
      let min = 1, max = -1;
      const offset = i * step;
      for (let j = 0; j < step; j++) {
        const val = data[offset + j] || 0;
        if (val < min) min = val;
        if (val > max) max = val;
      }
      const yMin = ((1 - (min + 1) / 2) * h);
      const yMax = ((1 - (max + 1) / 2) * h);
      ctx.moveTo(i, yMin);
      ctx.lineTo(i, yMax);
    }
    ctx.stroke();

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

  drawSpectrum(ctx, w, h) {
    const analyser = this.synth.analyser;
    if (!analyser) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    const barWidth = (w / bufferLength) * 2.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const barHeight = (dataArray[i] / 255) * h;
      ctx.fillStyle = this.accentColor;
      ctx.fillRect(x, h - barHeight, barWidth, barHeight);
      x += barWidth + 1;
      if (x > w) break;
    }
  }

  drawSpectrogram(ctx, w, h) {
    const analyser = this.synth.analyser;
    if (!analyser) return;

    const bufferLength = 128;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    this.spectrogramHistory.unshift(dataArray);
    if (this.spectrogramHistory.length > w) {
      this.spectrogramHistory.pop();
    }

    const colWidth = 2;
    for (let col = 0; col < this.spectrogramHistory.length; col++) {
      const slice = this.spectrogramHistory[col];
      const x = w - (col * colWidth);
      if (x < 0) break;

      const binH = h / slice.length;
      for (let b = 0; b < slice.length; b++) {
        const val = slice[b];
        const y = h - (b * binH);
        ctx.fillStyle = `hsl(${190 + (val * 0.4)}, 100%, ${val * 0.25}%)`;
        ctx.fillRect(x, y - binH, colWidth, binH);
      }
    }
  }
}
