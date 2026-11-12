import { CONV_PRESETS } from '../constants/reverbPresets.js';

import { saveCustomIR, getCustomIR } from '../store/customIrDb.js';
import { computeAcousticSizeScale } from '../store/useAppStore.js';

const FACTORY_DAMP_HZ = 3000;
const DEFAULT_IR_ID = 'deep_space';
const MAX_DAMP_HZ = 20000; // fully open high-cut == no damping
const MIN_DAMP_HZ = 1000;

/** Factory acoustic spaces (ids match the CONV_PRESETS manifest ids so stored state stays valid). */
export const LAB_SPACES = [
    { id: 'deep_space', icon: '🌌', name: 'Deep Space Void', duration: 4.2, dampHz: 3000, seed: 42 },
    { id: 'observatory', icon: '🚀', name: 'Apollo CM Capsule', duration: 1.8, dampHz: 4500, seed: 1969 },
    { id: 'subsurface', icon: '📡', name: 'VLA Dish Interior', duration: 3.1, dampHz: 3500, seed: 1980 },
    { id: 'nebula', icon: '🌑', name: 'Lunar Lava Tube', duration: 5.6, dampHz: 2200, seed: 7 },
    { id: 'metallic', icon: '🔩', name: 'Metallic Resonator', duration: 2.0, dampHz: 7000, seed: 314 },
];
const LAB_SPACE_MAP = new Map(LAB_SPACES.map((s) => [s.id, s]));

/** Resolves a convolution preset key to a manifest ID. Unknown or legacy keys fall back to the first factory preset. */
export function resolveConvPresetKey(key) {
    return CONV_PRESETS.some((p) => p.id === key) ? key : CONV_PRESETS[0].id;
}

/** Display metadata for any irId (factory spaces resolve fully; custom ids use the supplied fallback name). */
export function describeIr(irId, fallbackName) {
    const s = LAB_SPACE_MAP.get(irId);
    if (s) return { icon: s.icon, name: s.name };
    return { icon: '📁', name: fallbackName || 'Custom IR' };
}

const MAX_SHAPED_CACHE = 24; // LRU cap for shaped IR variants (fader drags would otherwise flood memory)
const MAX_SHAPED_SEC = 12;

/**
 * Normalizes acoustic-shaping params:
 *  damp (Hz high-cut, 20000 = open), reverse (bool),
 *  decay (0.5-10 s exponential envelope; 0 = none), size (0-100 fader; null = neutral 1.0x time axis).
 */
export function normalizeIrShape(shape) {
    const damp = Math.max(MIN_DAMP_HZ, Math.min(MAX_DAMP_HZ, Number(shape?.damp) || MAX_DAMP_HZ));
    const decayRaw = Number(shape?.decay);
    const decay = Number.isFinite(decayRaw) && decayRaw > 0 ? Math.round(Math.max(0.5, Math.min(10, decayRaw)) * 10) / 10 : 0;
    const sizeRaw = shape?.size;
    const hasSize = sizeRaw !== null && sizeRaw !== undefined && Number.isFinite(Number(sizeRaw));
    const size = hasSize ? Math.round(Math.max(0, Math.min(100, Number(sizeRaw)))) : null;
    return { damp, reverse: Boolean(shape?.reverse), decay, size };
}

export class IREngine {
    constructor() {
        this.audioCtx = null;
        this.activeIRBuffer = null; // legacy mirror of the most recently loaded buffer (display only)
        this.irName = 'Subterranean Hangar';
        this.isLoaded = false;
        // Per-track IR isolation: base and shaped buffers keyed by irId (shaped: `${irId}|d${hz}|r${0|1}`)
        this.irBufferCache = new Map();
    }

    initContext() {
        if (!this.audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContextClass({ sampleRate: 44100 });
        }
    }

    async loadBuiltinPreset(presetKey) {
        this.initContext();
        const id = resolveConvPresetKey(presetKey);
        const preset = CONV_PRESETS.find((p) => p.id === id);
        this.irName = preset.name;

        // Procedural IR comes from the per-id cache (generated lazily once)
        this.activeIRBuffer = this.getBuffer(id);
        this.isLoaded = true;
        return true;
    }

    /**
     * Returns the cached base buffer for an irId, lazily generating factory spaces.
     * Custom (non-factory) ids are only available after ensureBuffer()/registerCustomIr(); otherwise
     * the default factory space is returned so a render never fails on a missing IR.
     */
    getBuffer(irId) {
        this.initContext();
        const hit = this.irBufferCache.get(irId);
        if (hit) return hit;
        const space = LAB_SPACE_MAP.get(irId);
        if (space) {
            const buf = this.generateSyntheticIR(space.duration, space.dampHz, space.seed, 6.0);
            this.irBufferCache.set(irId, buf);
            return buf;
        }
        return irId === DEFAULT_IR_ID ? null : this.getBuffer(DEFAULT_IR_ID);
    }

    /** Async variant that can also restore a custom IR from the IndexedDB IR vault into the cache. */
    async ensureBuffer(irId) {
        if (!this.irBufferCache.has(irId) && !LAB_SPACE_MAP.has(irId)) {
            try {
                const rec = await getCustomIR(irId);
                if (rec && rec.buffer) {
                    this.initContext();
                    this.irBufferCache.set(irId, rec.buffer);
                }
            } catch (err) {
                console.warn('[IREngine] Custom IR vault unavailable:', err);
            }
        }
        return this.getBuffer(irId);
    }

    /**
     * Decodes a user WAV into the in-memory cache and returns its { id, name }.
     * Nothing is written to IndexedDB here; call persistCustomIr(id, name) when the space is committed.
     */
    async registerCustomIr(arrayBuffer, fileName) {
        this.initContext();
        const decoded = await this.audioCtx.decodeAudioData(arrayBuffer);
        const maxSamples = Math.min(decoded.length, 44100 * 4);
        const buf = this.audioCtx.createBuffer(Math.min(2, decoded.numberOfChannels), maxSamples, 44100);
        for (let c = 0; c < buf.numberOfChannels; c++) {
            buf.getChannelData(c).set(decoded.getChannelData(c).subarray(0, maxSamples));
        }
        const name = String(fileName || 'Custom IR').replace(/\.[^/.]+$/, '');
        const id = `custom_ir_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        this.irBufferCache.set(id, buf);
        return { id, name };
    }

    /** Writes a cached custom IR into the IndexedDB IR vault (commit-time persistence). */
    async persistCustomIr(id, name) {
        const buf = this.irBufferCache.get(id);
        if (!buf) return false;
        await saveCustomIR(id, { id, name, sampleRate: buf.sampleRate, duration: buf.duration, channels: buf.numberOfChannels }, buf);
        return true;
    }

    /** Base buffer -> high-cut damped and/or reversed copy, cached per shape. */
    getShapedBuffer(irId, shape) {
        const base = this.getBuffer(irId);
        const { damp, reverse, decay, size } = normalizeIrShape(shape);
        const sizeScale = size === null ? 1 : computeAcousticSizeScale(size);
        if (!base || (damp >= MAX_DAMP_HZ && !reverse && !decay && sizeScale === 1)) return base;
        let key = `${irId}|d${damp}|r${reverse ? 1 : 0}`;
        if (decay || size !== null) key += `|e${decay}|s${size === null ? 'n' : size}`;
        const hit = this.irBufferCache.get(key);
        if (hit) {
            if (this._shapedKeys) {
                const at = this._shapedKeys.indexOf(key);
                if (at >= 0) { this._shapedKeys.splice(at, 1); this._shapedKeys.push(key); }
            }
            return hit;
        }
        // SIZE: scale the time axis of the impulse (linear-interpolated resample), capped in length
        const sr = base.sampleRate;
        const outLen = Math.max(32, Math.min(Math.floor(base.length * sizeScale), Math.floor(sr * MAX_SHAPED_SEC)));
        const out = this.audioCtx.createBuffer(base.numberOfChannels, outLen, sr);
        const alpha = damp >= MAX_DAMP_HZ ? 1 : 1 - Math.exp(-2 * Math.PI * damp / sr);
        for (let c = 0; c < base.numberOfChannels; c++) {
            const src = base.getChannelData(c);
            const dst = out.getChannelData(c);
            let y = 0;
            for (let i = 0; i < outLen; i++) {
                let s;
                if (sizeScale === 1) {
                    s = src[i] || 0;
                } else {
                    const p = i / sizeScale;
                    const i0 = Math.floor(p);
                    const f = p - i0;
                    s = (src[i0] || 0) * (1 - f) + (src[Math.min(src.length - 1, i0 + 1)] || 0) * f;
                }
                y += alpha * (s - y);
                // DECAY: exponential envelope e^(-3t / decaySec) (-26 dB at t = decaySec)
                dst[i] = decay ? y * Math.exp((-3 * (i / sr)) / decay) : y;
            }
            if (reverse) dst.reverse();
        }
        this.irBufferCache.set(key, out);
        if (!this._shapedKeys) this._shapedKeys = [];
        this._shapedKeys.push(key);
        while (this._shapedKeys.length > MAX_SHAPED_CACHE) this.irBufferCache.delete(this._shapedKeys.shift());
        return out;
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

    generateSyntheticIR(decaySec, dampHz, seed = 42, maxSec = 4.0) {
        const numSamples = Math.floor(44100 * Math.min(maxSec, decaySec));
        const buffer = this.audioCtx.createBuffer(2, numSamples, 44100);
        const left = buffer.getChannelData(0);
        const right = buffer.getChannelData(1);

        const dampAlpha = 1 - Math.exp(-2 * Math.PI * dampHz / 44100);
        let filterL = 0, filterR = 0;

        let prng = seed;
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

    async renderConvolution(audioDataL, audioDataR, audioDataSize, preDelayMs, wetRatio, irId = DEFAULT_IR_ID, shape = null) {
        if (!this.isLoaded || wetRatio <= 0.001) return;

        // Per-track IR: resolve the buffer for THIS irId (never the shared "active" buffer)
        await this.ensureBuffer(irId);
        const irBuffer = this.getShapedBuffer(irId, shape);
        if (!irBuffer) return;

        const sampleRate = 44100;
        const preDelaySamples = Math.floor((preDelayMs / 1000) * sampleRate);
        const totalRenderSamples = audioDataSize + irBuffer.length + preDelaySamples;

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
        convolver.buffer = irBuffer;

        const preDelayNode = offlineCtx.createDelay(1.0);
        preDelayNode.delayTime.value = Math.max(0.0001, preDelayMs / 1000);

        source.connect(preDelayNode);
        preDelayNode.connect(convolver);
        // LOW CUT: offline high-pass on the wet path keeps the committed low end clear
        const lowCutHz = Math.max(20, Math.min(1000, Number(shape?.lowCut ?? 150) || 150));
        const lowCutFilter = offlineCtx.createBiquadFilter();
        lowCutFilter.type = 'highpass';
        lowCutFilter.frequency.value = lowCutHz;

        convolver.connect(lowCutFilter);
        lowCutFilter.connect(offlineCtx.destination);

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

/** Pure L3 generator: stereo decaying damped-noise impulse for an algorithmic preset (Reverb Lab view buffer). */
export function buildAlgImpulse(preset, decaySec, size, sampleRate = 44100) {
  const dur = Math.max(0.3, Math.min(10, decaySec * (preset?.decayMul ?? 1) * Math.sqrt(computeAcousticSizeScale(size))));
  const pre = Math.floor(((preset?.preDelayMs ?? 0) / 1000) * sampleRate);
  const len = pre + Math.floor(dur * sampleRate);
  const alpha = Math.max(0.05, Math.min(1, 1 - (preset?.dampMul ?? 0.5) * 0.9));
  const density = 0.35 + (Math.max(0, Math.min(100, size)) / 100) * 0.65;
  const chans = [new Float32Array(len), new Float32Array(len)];
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
  chans.forEach((d) => {
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / (len - pre);
      lp += alpha * (rnd() - lp);
      d[i] = lp * Math.exp(-6.9 * t) * (0.4 + density * 0.6) * (preset?.gain ?? 1);
    }
  });
  return {
    numberOfChannels: 2,
    length: len,
    sampleRate,
    duration: len / sampleRate,
    getChannelData: (c) => chans[c],
  };
}

export function getSharedIREngine() {
    if (!sharedIREngine) {
        sharedIREngine = new IREngine();
        sharedIREngine.loadBuiltinPreset('deep_space');
    }
    return sharedIREngine;
}
