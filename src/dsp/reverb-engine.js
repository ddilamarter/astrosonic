/**
 * 04 REVERB convolution renderer. The stereo IR comes from the memoized FDN network in reverbCircuits.js
 * (buildReverbCircuitIR, shared with the live convolver so live and WAV export stay in parity). The dry pair is
 * convolved with the IR via uniform partitioned Radix-2 FFT overlap-add (8192 hop / 16384 FFT, cached twiddles and
 * per-IR partition spectra) instead of a per-sample feedback loop.
 */
import { buildReverbCircuitIR, circuitParams, resolveReverbMode } from './reverbCircuits.js';

const SR = 44100;
const HOP = 8192;
const FFT_SIZE = HOP * 2;
const HALF = HOP + 1;

/** Legacy alias kept for callers that still resolve a key; every key now maps to a circuit mode. */
export function resolveAlgPresetKey(key) {
    return resolveReverbMode(key);
}

// ---- Radix-2 iterative Cooley-Tukey FFT (cached twiddles / bit-reversal per size) ----
const fftTables = new Map();
function getFftTables(n) {
    let t = fftTables.get(n);
    if (t) return t;
    // Stage with half-size `half` owns slots [half - 1, 2 * half - 1): butterflies read twiddles sequentially.
    const stageCos = new Float64Array(n - 1);
    const stageSin = new Float64Array(n - 1);
    for (let half = 1; half < n; half <<= 1) {
        const size = half << 1;
        const off = half - 1;
        for (let k = 0; k < half; k++) {
            stageCos[off + k] = Math.cos((2 * Math.PI * k) / size);
            stageSin[off + k] = Math.sin((2 * Math.PI * k) / size);
        }
    }
    const rev = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) {
        let r = 0;
        for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
        rev[i] = r;
    }
    t = { stageCos, stageSin, rev };
    fftTables.set(n, t);
    return t;
}

/** In-place complex FFT. `inverse` uses +i twiddles and divides by n. */
function fft(re, im, inverse) {
    const n = re.length;
    const { stageCos, stageSin, rev } = getFftTables(n);
    for (let i = 0; i < n; i++) {
        const j = rev[i];
        if (j > i) {
            let t = re[i]; re[i] = re[j]; re[j] = t;
            t = im[i]; im[i] = im[j]; im[j] = t;
        }
    }
    // Stage half=1: twiddle is exactly 1, so the butterfly is a pure add/sub pair (no table reads).
    for (let a = 0; a < n; a += 2) {
        const b = a + 1;
        const tr = re[b];
        const ti = im[b];
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
    }
    const sign = inverse ? 1 : -1;
    for (let half = 2; half < n; half <<= 1) {
        const size = half << 1;
        const off = half - 1;
        for (let start = 0; start < n; start += size) {
            for (let k = 0; k < half; k++) {
                const wr = stageCos[off + k];
                const wi = sign * stageSin[off + k];
                const a = start + k;
                const b = a + half;
                const tr = re[b] * wr - im[b] * wi;
                const ti = re[b] * wi + im[b] * wr;
                re[b] = re[a] - tr;
                im[b] = im[a] - ti;
                re[a] += tr;
                im[a] += ti;
            }
        }
    }
    if (inverse) {
        for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
    }
}


// ---- Per-IR partition spectra (computed once per cached IR channel) ----
const partitionCache = new WeakMap();
function getPartitionSpectra(h) {
    const cached = partitionCache.get(h);
    if (cached) return cached;
    const parts = Math.max(1, Math.ceil(h.length / HOP));
    const spectra = [];
    for (let p = 0; p < parts; p++) {
        const re = new Float64Array(FFT_SIZE);
        const im = new Float64Array(FFT_SIZE);
        for (let j = 0; j < HOP; j++) {
            const idx = p * HOP + j;
            re[j] = idx < h.length ? h[idx] : 0;
        }
        fft(re, im, false);
        spectra.push({ re, im });
    }
    partitionCache.set(h, spectra);
    return spectra;
}

// ---- Module-level scratch (grow-on-demand; reused across calls, never reallocated on the hot path) ----
// ringRe/ringIm: per-slot packed spectra, layout (slot * 2 + channel) * FFT_SIZE. inRe/inIm: packed L+iR block
// (then the R accumulator). accRe/accIm: L accumulator, then W = X_L-acc + i * X_R-acc for the packed inverse.
// outRe/outIm: overlap-add carry (left / right tails).
let ringRe = new Float64Array(0);
let ringIm = new Float64Array(0);
const inRe = new Float64Array(FFT_SIZE);
const inIm = new Float64Array(FFT_SIZE);
const accRe = new Float64Array(FFT_SIZE);
const accIm = new Float64Array(FFT_SIZE);
const outRe = new Float64Array(HOP);
const outIm = new Float64Array(HOP);

function ensureRing(P) {
    const len = P * 2 * FFT_SIZE;
    if (ringRe.length < len) {
        ringRe = new Float64Array(len);
        ringIm = new Float64Array(len);
    }
}

/** True when the morph envelope carries any energy (static playback => false, morph pass skipped). */
function envHasEnergy(env, N) {
    for (let i = 0; i < N; i++) if (env[i] > 0) return true;
    return false;
}

/**
 * Stereo uniform partitioned overlap-add convolution of (L, R) with the IR pair (irL, irR).
 * L + iR is packed into one forward complex FFT per block; X_L / X_R are unpacked by conjugate symmetry.
 * The two real output channels are packed into one inverse FFT (yL + i yR) since both are real.
 */
function convolveStereo2(L, R, N, hL, hR) {
    const P = Math.max(hL.length, hR.length);
    ensureRing(P);
    const ringSpan = 2 * FFT_SIZE;
    ringRe.fill(0, 0, P * ringSpan);
    ringIm.fill(0, 0, P * ringSpan);
    outRe.fill(0);
    outIm.fill(0);
    const outL = new Float32Array(N);
    const outR = new Float32Array(N);
    const blocks = Math.ceil(N / HOP);
    for (let k = 0; k < blocks; k++) {
        const base = k * HOP;
        for (let j = 0; j < HOP; j++) {
            const idx = base + j;
            inRe[j] = idx < N ? L[idx] : 0;
            inIm[j] = idx < N ? R[idx] : 0;
        }
        inRe.fill(0, HOP, FFT_SIZE);
        inIm.fill(0, HOP, FFT_SIZE);
        fft(inRe, inIm, false);
        const slot = (k % P) * ringSpan;
        const sL = slot;
        const sR = slot + FFT_SIZE;
        for (let f = 0; f < FFT_SIZE; f++) {
            const m = (FFT_SIZE - f) & (FFT_SIZE - 1);
            const zr = inRe[f], zi = inIm[f], mr = inRe[m], mi = inIm[m];
            ringRe[sL + f] = 0.5 * (zr + mr);
            ringIm[sL + f] = 0.5 * (zi - mi);
            ringRe[sR + f] = 0.5 * (zi + mi);
            ringIm[sR + f] = 0.5 * (mr - zr);
        }
        accRe.fill(0, 0, HALF);
        accIm.fill(0, 0, HALF);
        inRe.fill(0, 0, HALF);
        inIm.fill(0, 0, HALF);
        const maxP = Math.min(k, P - 1);
        // Y_L and Y_R are Hermitian (real inputs x real IRs): accumulate bins 0..HOP only, mirror the rest below.
        for (let p = 0; p <= maxP; p++) {
            const s = ((k - p) % P) * ringSpan;
            if (p < hL.length) {
                const hr = hL[p].re, hi = hL[p].im;
                for (let f = 0; f < HALF; f++) {
                    const ar = ringRe[s + f], ai = ringIm[s + f];
                    accRe[f] += hr[f] * ar - hi[f] * ai;
                    accIm[f] += hr[f] * ai + hi[f] * ar;
                }
            }
            if (p < hR.length) {
                const hr = hR[p].re, hi = hR[p].im;
                const sr = s + FFT_SIZE;
                for (let f = 0; f < HALF; f++) {
                    const ar = ringRe[sr + f], ai = ringIm[sr + f];
                    inRe[f] += hr[f] * ar - hi[f] * ai;
                    inIm[f] += hr[f] * ai + hi[f] * ar;
                }
            }
        }
        // Hermitian mirror: Y[N-f] = conj(Y[f]). inRe/inIm = Y_R, accRe/accIm = Y_L.
        for (let f = HALF; f < FFT_SIZE; f++) {
            const m = FFT_SIZE - f;
            accRe[f] = accRe[m];
            accIm[f] = -accIm[m];
            inRe[f] = inRe[m];
            inIm[f] = -inIm[m];
        }
        // W = Y_L + i * Y_R (inRe / inIm hold Y_R; Y_L lives in accRe / accIm)
        for (let f = 0; f < FFT_SIZE; f++) {
            const wr = accRe[f] - inIm[f];
            const wi = accIm[f] + inRe[f];
            accRe[f] = wr;
            accIm[f] = wi;
        }
        fft(accRe, accIm, true);
        for (let j = 0; j < HOP; j++) {
            const idx = base + j;
            if (idx < N) {
                outL[idx] = accRe[j] + outRe[j];
                outR[idx] = accIm[j] + outIm[j];
            }
            outRe[j] = accRe[j + HOP];
            outIm[j] = accIm[j + HOP];
        }
    }
    return { wetL: outL, wetR: outR };
}

/** Stereo convolution of the dry pair with the cached stereo IR: L * irL and R * irR. */
function convolveStereo(L, R, N, ir) {
    return convolveStereo2(L, R, N, getPartitionSpectra(ir.getChannelData(0)), getPartitionSpectra(ir.getChannelData(1)));
}

/**
 * Offline 04 REVERB render: the FDN stereo IR (same network as the live convolver) convolved with the buffer via FFT.
 * `reverbBloom` (0..1, from SPACE BLOOM) scales the wet send per sample; absent or 1 = static anchor.
 * Equal-power dry/wet sum (quarter-sine) with RMS calibration so the wet level matches the dry level at 100%.
 */
export function applyReverb(audioDataL, audioDataR, audioDataSize, enableReverb, reverbDecaySec, reverbDampHz, reverbWetRatio, mode, size = 35, opts = {}) {
    if (!enableReverb || reverbWetRatio <= 0.001) return;
    const N = audioDataSize;
    const params = {
        mode,
        decaySec: reverbDecaySec,
        highDampHz: opts.highDampHz ?? reverbDampHz,
        preDelayMs: opts.preDelayMs ?? 0,
        lowCutHz: opts.lowCutHz ?? 150,
        size,
        diffusion: opts.diffusion,
        modulation: opts.modulation,
        sampleRate: SR,
    };
    const wetTrim = circuitParams(params, SR).wetTrim;
    const { wetL, wetR } = convolveStereo(audioDataL, audioDataR, N, buildReverbCircuitIR(params));
    const morph = opts.morph;
    // Second morph convolution only while the shaper is actively modulating SIZE / DAMP (never on static playback).
    const morphOn = !!(morph && morph.env && (morph.depth === undefined || morph.depth > 0) && envHasEnergy(morph.env, N));
    if (morphOn) {
        // SIZE / DAMP shaper target: crossfade the base IR with the IR at the shaped extreme (per-sample env 0..1).
        const alt = convolveStereo(audioDataL, audioDataR, N, buildReverbCircuitIR({
            ...params,
            highDampHz: morph.highDampHz ?? reverbDampHz,
            size: morph.size ?? size,
            diffusion: morph.diffusion ?? opts.diffusion,
        }));
        for (let i = 0; i < N; i++) {
            const e = morph.env[i];
            wetL[i] += (alt.wetL[i] - wetL[i]) * e;
            wetR[i] += (alt.wetR[i] - wetR[i]) * e;
        }
    }
    const bloom = opts.bloomEnv;
    let pDry = 0, pWet = 0;
    for (let i = 0; i < N; i++) {
        pDry += audioDataL[i] * audioDataL[i] + audioDataR[i] * audioDataR[i];
        pWet += wetL[i] * wetL[i] + wetR[i] * wetR[i];
    }
    // WET shaper gate is applied AFTER RMS calibration so gating / ducking really changes the wet level.
    if (bloom) {
        for (let i = 0; i < N; i++) {
            wetL[i] *= bloom[i];
            wetR[i] *= bloom[i];
        }
    }
    const wetMatch = pWet > 1e-12 ? Math.sqrt(pDry / pWet) : 0.0;
    const theta = Math.max(0, Math.min(1, reverbWetRatio)) * (Math.PI / 2);
    const gDry = Math.cos(theta);
    const gWet = Math.sin(theta) * wetTrim;
    for (let i = 0; i < N; i++) {
        audioDataL[i] = audioDataL[i] * gDry + wetL[i] * wetMatch * gWet;
        audioDataR[i] = audioDataR[i] * gDry + wetR[i] * wetMatch * gWet;
    }
}
