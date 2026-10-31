import { CONV_PRESETS } from '../constants/reverbPresets.js';

const FACTORY_DAMP_HZ = 3000;

/** Resolves a convolution preset key to a manifest ID. Unknown or legacy keys fall back to the first factory preset. */
export function resolveConvPresetKey(key) {
    return CONV_PRESETS.some((p) => p.id === key) ? key : CONV_PRESETS[0].id;
}

export class IREngine {
    constructor() {
        this.audioCtx = null;
        this.activeIRBuffer = null;
        this.irName = 'Subterranean Hangar';
        this.isLoaded = false;
        
    }

    initContext() {
        if (!this.audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContextClass({ sampleRate: 44100 });
        }
    }

    async loadBuiltinPreset(presetKey) {
        this.initContext();
        const preset = CONV_PRESETS.find((p) => p.id === resolveConvPresetKey(presetKey));
        this.irName = preset.name;

        // Generate procedural acoustic Impulse Response buffer from the manifest duration
        this.activeIRBuffer = this.generateSyntheticIR(preset.duration, FACTORY_DAMP_HZ);
        this.isLoaded = true;
        return true;
    }

    async loadCustomWav(arrayBuffer, fileName) {
        this.initContext();
        try {
            const decoded = await this.audioCtx.decodeAudioData(arrayBuffer);
            // Cap custom IR length to 4.0s to ensure instant offline rendering
            const maxSamples = Math.min(decoded.length, 44100 * 4);
            const trimmedBuffer = this.audioCtx.createBuffer(
                Math.min(2, decoded.numberOfChannels),
                maxSamples,
                44100
            );

            for (let c = 0; c < trimmedBuffer.numberOfChannels; c++) {
                trimmedBuffer.getChannelData(c).set(decoded.getChannelData(c).subarray(0, maxSamples));
            }

            this.activeIRBuffer = trimmedBuffer;
            this.irName = fileName || 'Custom IR';
            this.isLoaded = true;
            return true;
        } catch (err) {
            console.error('[IREngine] Failed to decode custom WAV file:', err);
            return false;
        }
    }

    generateSyntheticIR(decaySec, dampHz) {
        const numSamples = Math.floor(44100 * Math.min(4.0, decaySec));
        const buffer = this.audioCtx.createBuffer(2, numSamples, 44100);
        const left = buffer.getChannelData(0);
        const right = buffer.getChannelData(1);

        const dampAlpha = 1 - Math.exp(-2 * Math.PI * dampHz / 44100);
        let filterL = 0, filterR = 0;

        let prng = 42;
        function rand() {
            prng = (prng * 1664525 + 1013904223) % 4294967296;
            return (prng / 4294967296) * 2 - 1;
        }

        for (let i = 0; i < numSamples; i++) {
            const t = i / 44100;
            const env = Math.exp(-t * (5.5 / decaySec));

            const rawL = rand() * env;
            const rawR = rand() * env;

            filterL += dampAlpha * (rawL - filterL);
            filterR += dampAlpha * (rawR - filterR);

            left[i] = filterL;
            right[i] = filterR;
        }

        return buffer;
    }

    getTelemetry() {
        const buf = this.activeIRBuffer;
        if (!buf) return null;
        let peak = 0;
        for (let c = 0; c < buf.numberOfChannels; c++) {
            const data = buf.getChannelData(c);
            for (let i = 0; i < data.length; i++) {
                const a = Math.abs(data[i]);
                if (a > peak) peak = a;
            }
        }
        return { duration: buf.duration, channels: buf.numberOfChannels, sampleRate: buf.sampleRate, peak };
    }

    drawIRWaveform(canvas, color = '#00e5ff') {
        if (!canvas || !this.activeIRBuffer) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(0, 229, 255, 0.15)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;

        const data = this.activeIRBuffer.getChannelData(0);
        const step = Math.max(1, Math.floor(data.length / w));

        // Normalize display so quiet IRs remain readable
        let peak = 0.0001;
        for (let i = 0; i < data.length; i++) {
            const a = Math.abs(data[i]);
            if (a > peak) peak = a;
        }
        const norm = 0.92 / peak;

        ctx.beginPath();
        ctx.moveTo(0, h / 2);

        for (let i = 0; i < w; i++) {
            let min = 1, max = -1;
            const offset = i * step;
            for (let j = 0; j < step; j++) {
                const val = data[offset + j] || 0;
                if (val < min) min = val;
                if (val > max) max = val;
            }
            const y1 = ((1 - min * norm) / 2) * h;
            const y2 = ((1 - max * norm) / 2) * h;
            ctx.moveTo(i, y1);
            ctx.lineTo(i, y2);
        }
        ctx.stroke();
    }

    async renderConvolution(audioDataL, audioDataR, audioDataSize, preDelayMs, wetRatio) {
        if (!this.isLoaded || !this.activeIRBuffer || wetRatio <= 0.001) return;

        const sampleRate = 44100;
        const preDelaySamples = Math.floor((preDelayMs / 1000) * sampleRate);
        const totalRenderSamples = audioDataSize + this.activeIRBuffer.length + preDelaySamples;

        // Blazingly fast C++ SIMD accelerated offline convolution via OfflineAudioContext
        const offlineCtx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(
            2,
            totalRenderSamples,
            sampleRate
        );

        const dryBuffer = offlineCtx.createBuffer(2, audioDataSize, sampleRate);
        dryBuffer.getChannelData(0).set(audioDataL);
        dryBuffer.getChannelData(1).set(audioDataR);

        const source = offlineCtx.createBufferSource();
        source.buffer = dryBuffer;

        const convolver = offlineCtx.createConvolver();
        convolver.buffer = this.activeIRBuffer;

        const preDelayNode = offlineCtx.createDelay(1.0);
        preDelayNode.delayTime.value = Math.max(0.0001, preDelayMs / 1000);

        source.connect(preDelayNode);
        preDelayNode.connect(convolver);
        convolver.connect(offlineCtx.destination);

        source.start(0);


        const renderedBuffer = await offlineCtx.startRendering();
        const convL = renderedBuffer.getChannelData(0);
        const convR = renderedBuffer.getChannelData(1);

        // Normalize energy scaling to match dry signal headroom
        let irMax = 0.0001;
        for (let i = 0; i < renderedBuffer.length; i++) {
            if (Math.abs(convL[i]) > irMax) irMax = Math.abs(convL[i]);
            if (Math.abs(convR[i]) > irMax) irMax = Math.abs(convR[i]);
        }
        const irScale = 0.75 / irMax;

        // Blend dry signal with C++ SIMD rendered IR reverb tail
        for (let i = 0; i < audioDataSize; i++) {
            const wetL = convL[i] * irScale;
            const wetR = convR[i] * irScale;

            audioDataL[i] = (audioDataL[i] * (1.0 - wetRatio)) + (wetL * wetRatio);
            audioDataR[i] = (audioDataR[i] * (1.0 - wetRatio)) + (wetR * wetRatio);
        }
    }
}

// Shared singleton: the React hook (render pipeline), ConvolutionLoader and CosmicReverbCard all use this instance.
let sharedIREngine = null;
export function getSharedIREngine() {
    if (!sharedIREngine) {
        sharedIREngine = new IREngine();
        sharedIREngine.loadBuiltinPreset('deep_space');
    }
    return sharedIREngine;
}
