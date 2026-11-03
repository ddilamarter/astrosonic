/**
 * Algorithmic reverb: Schroeder/Freeverb topology (parallel damped combs -> series allpasses)
 * with 10 acoustically distinct algorithms. Each algorithm varies:
 *  - comb geometry (delay-length table x size scale -> room size / modal density)
 *  - L/R comb offset (stereo decorrelation)
 *  - allpass count / coefficient (diffusion smoothness)
 *  - decay multiplier and damping multiplier (RT60 + brightness)
 *  - pre-delay and stereo width (cross-feed between the two wet channels)
 */
import { ALG_PRESETS, LEGACY_REVERB_MAP } from '../constants/reverbPresets.js';

const SR = 44100;

const BASE_COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]; // classic Freeverb tuning
const BASE_ALLPASS = [225, 341, 441, 556, 713, 827];

const DEFAULT_DECAY_SEC = 2.0;
const DEFAULT_DAMP_HZ = 6000;
const STEREO_SPREAD = 23; // L/R comb and allpass length offset in samples (classic Freeverb stereo spread)
const FALLBACK_ALG_ID = 'intimate_studio';

/** Resolves any algorithmic preset key (canonical or legacy) to a canonical manifest ID. */
export function resolveAlgPresetKey(key) {
    const id = LEGACY_REVERB_MAP[key] ?? key;
    return ALG_PRESETS.some((p) => p.id === id) ? id : FALLBACK_ALG_ID;
}

function processComb(input, out, N, dLen, feedback, dampFactor) {
    const buf = new Float32Array(dLen);
    let idx = 0;
    let filterStore = 0.0;
    for (let i = 0; i < N; i++) {
        const output = buf[idx];
        filterStore = (output * (1.0 - dampFactor)) + (filterStore * dampFactor);
        buf[idx] = input[i] + (filterStore * feedback);
        out[i] += output;
        idx++;
        if (idx >= dLen) idx = 0;
    }
}

function processAllpass(data, N, dLen, g) {
    const buf = new Float32Array(dLen);
    let idx = 0;
    for (let i = 0; i < N; i++) {
        const bufOut = buf[idx];
        const inVal = data[i];
        buf[idx] = inVal + (bufOut * g);
        data[i] = bufOut - (inVal * g);
        idx++;
        if (idx >= dLen) idx = 0;
    }
}


export function applyReverb(audioDataL, audioDataR, audioDataSize, enableReverb, reverbDecaySec, reverbDampHz, reverbWetRatio, presetKey, sizeMul = 1) {
    if (!enableReverb || reverbWetRatio <= 0.001) return;

    const alg = ALG_PRESETS.find((p) => p.id === resolveAlgPresetKey(presetKey));
    // SIZE fader multiplier (computeAcousticSizeScale) scales every comb / allpass delay line
    const sizeK = Number.isFinite(Number(sizeMul)) && Number(sizeMul) > 0 ? Number(sizeMul) : 1;
    const N = audioDataSize;

    const decaySec = Math.max(0.1, (Number(reverbDecaySec) || DEFAULT_DECAY_SEC) * alg.decayMul);
    // Lab DAMPING (1000-20000 Hz) is the high-frequency absorption ceiling; the preset's dampMul scales it
    const userDampHz = Number(reverbDampHz) > 100 ? Math.max(1000, Math.min(20000, Number(reverbDampHz))) : DEFAULT_DAMP_HZ;
    const dampHz = Math.max(500, Math.min(20000, userDampHz * alg.dampMul));
    // One-pole lowpass inside each comb: lower cutoff -> larger coefficient -> darker tail
    const dampFactor = Math.max(0.05, Math.min(0.95, Math.exp(-2 * Math.PI * dampHz / SR)));

    // Pre-delayed feed for the wet path
    const preSamples = Math.floor((alg.preDelayMs / 1000) * SR);
    let inL = audioDataL;
    let inR = audioDataR;
    if (preSamples > 0) {
        inL = new Float32Array(N);
        inR = new Float32Array(N);
        for (let i = preSamples; i < N; i++) {
            inL[i] = audioDataL[i - preSamples];
            inR[i] = audioDataR[i - preSamples];
        }
    }

    const outL = new Float32Array(N);
    const outR = new Float32Array(N);

    // Per-comb feedback for a true RT60: g = 10^(-3 * delay / (sr * RT60))
    const rt60Feedback = (len) => Math.min(0.985, Math.pow(10, (-3 * len) / (SR * decaySec)));

    for (let k = 0; k < BASE_COMBS.length; k++) {
        const lenL = Math.max(32, Math.round(BASE_COMBS[k] * alg.sizeScale * sizeK));
        const lenR = lenL + STEREO_SPREAD;
        processComb(inL, outL, N, lenL, rt60Feedback(lenL), dampFactor);
        processComb(inR, outR, N, lenR, rt60Feedback(lenR), dampFactor);
    }

    for (let k = 0; k < alg.apCount; k++) {
        const base = BASE_ALLPASS[k % BASE_ALLPASS.length];
        const lenL = Math.max(16, Math.round(base * Math.max(0.5, alg.sizeScale) * sizeK));
        processAllpass(outL, N, lenL, alg.apGain);
        processAllpass(outR, N, lenL + STEREO_SPREAD, alg.apGain);
    }

    // Stereo width: cross-feed between wet channels (1 = fully decorrelated, 0 = mono)
    const w1 = 0.5 * (1 + alg.width);
    const w2 = 0.5 * (1 - alg.width);
    // Quarter-Sine Equal-Power Law: theta = mix * PI/2, g_dry = cos(theta), g_wet = sin(theta)
    const mixTheta = Math.max(0, Math.min(1, reverbWetRatio)) * (Math.PI / 2);
    const gDry = Math.cos(mixTheta);
    const gWet = Math.sin(mixTheta);
    // Stereo width cross-feed + algorithm gain applied in place, accumulating dry/wet stereo power
    let pDry = 0, pWet = 0;
    for (let i = 0; i < N; i++) {
        const l = audioDataL[i];
        const r = audioDataR[i];
        pDry += l * l + r * r;
        const wl = (outL[i] * w1 + outR[i] * w2) * alg.gain;
        const wr = (outR[i] * w1 + outL[i] * w2) * alg.gain;
        outL[i] = wl;
        outR[i] = wr;
        pWet += wl * wl + wr * wr;
    }
    // Wet-to-Dry RMS calibration before equal-power summing
    const wetMatch = pWet > 1e-12 ? Math.sqrt(pDry / pWet) : 0.0;
    for (let i = 0; i < N; i++) {
        audioDataL[i] = (audioDataL[i] * gDry) + (outL[i] * wetMatch * gWet);
        audioDataR[i] = (audioDataR[i] * gDry) + (outR[i] * wetMatch * gWet);
    }
}
