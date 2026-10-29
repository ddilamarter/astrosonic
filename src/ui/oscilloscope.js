export class Oscilloscope {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
        this.accentColor = '#00e5ff';
        this.animationFrameId = null;

        this.init();
    }

    init() {
        if (!this.canvas) return;
        window.addEventListener('resize', () => this.resizeCanvas());
        this.resizeCanvas();
    }

    setAccentColor(color) {
        this.accentColor = color;
    }

    resizeCanvas() {
        if (!this.canvas) return;
        this.canvas.width = this.canvas.offsetWidth || 500;
        this.canvas.height = this.canvas.offsetHeight || 75;
    }

    draw(audioData, audioDataSize, isPlaying, audioCtx, playStartTime, barDuration) {
        if (!this.canvas || !this.ctx) return;

        const w = this.canvas.width || 500;
        const h = this.canvas.height || 75;
        this.ctx.clearRect(0, 0, w, h);
        this.ctx.beginPath();
        this.ctx.strokeStyle = this.accentColor;
        this.ctx.lineWidth = 1;

        const step = Math.max(1, Math.floor(audioDataSize / w));
        for (let i = 0; i < w; i++) {
            let min = 1, max = -1;
            const offset = i * step;
            for (let j = 0; j < step; j++) {
                const idx = offset + j;
                if (idx < audioDataSize) {
                    const val = audioData[idx];
                    if (val < min) min = val;
                    if (val > max) max = val;
                }
            }
            const yMin = (1 - (min + 1) / 2) * h;
            const yMax = (1 - (max + 1) / 2) * h;
            this.ctx.moveTo(i, yMin);
            this.ctx.lineTo(i, yMax);
        }
        this.ctx.stroke();

        if (isPlaying && audioCtx && barDuration > 0) {
            const elapsed = (audioCtx.currentTime - playStartTime) % barDuration;
            const playheadX = (elapsed / barDuration) * w;

            this.ctx.beginPath();
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 2;
            this.ctx.moveTo(playheadX, 0);
            this.ctx.lineTo(playheadX, h);
            this.ctx.stroke();
        }
    }

    startLoop(renderCallback) {
        this.stopLoop();
        const animate = () => {
            renderCallback();
            this.animationFrameId = requestAnimationFrame(animate);
        };
        this.animationFrameId = requestAnimationFrame(animate);
    }

    stopLoop() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }
}