import { resolveOverdriveMode, overdriveWaveshape, OVERDRIVE_INPUT_TRIM, OVERDRIVE_SAG, warmthEvenOrder, warmthShelfDb, warmthPeakingCoefs, WARMTH_SHELF_HZ } from '../constants/overdrivePresets.js';

export function applyOverdrive(audioData, audioDataSize, config) {
    if (!config || !config.enableOverdrive) return;

    const driveNorm = (config.overdriveDrive !== undefined ? config.overdriveDrive : 15) / 100;
    const midFocusHz = config.overdriveTone !== undefined ? config.overdriveTone : 800; // 300 Hz - 2500 Hz
    const warmthBias = config.overdriveWarmth !== undefined ? config.overdriveWarmth : 0.05;
    // Perceptual DRY/WET taper (w = x^1.35, exact 0 / 1 at the ends); identical to synth-engine dspMixTaper.
    const mixX = Math.max(0, Math.min(100, Number(config.overdriveMix !== undefined ? config.overdriveMix : 50))) / 100;
    const wetRatio = mixX === 0 ? 0 : mixX === 1 ? 1 : Math.pow(mixX, 1.35);

    if (wetRatio <= 0.001) return;

    // Equal-power crossfade gains: theta = mix * PI/2, g_dry = cos(theta), g_wet = sin(theta)
    const mixTheta = Math.min(1, wetRatio) * (Math.PI / 2);
    const gDry = Math.cos(mixTheta);
    const gWet = Math.sin(mixTheta);

    // Circuit topology: Tweed / Octal / Fuzz (legacy silicon/klone ids resolve to Tweed)
    const mode = resolveOverdriveMode(config.overdriveMode);
    const inputTrim = OVERDRIVE_INPUT_TRIM[mode.id] || 1.0;
    const sagDepth = OVERDRIVE_SAG[mode.id] || 0;

    // Expanded Gain Factor: 1.0 (clean) to 25.0 (heavy saturating growl)
    const gainFactor = (1.0 + (driveNorm * 24.0)) * inputTrim;

    // No empirical attenuator: loudness is calibrated by Wet-to-Dry RMS matching after the loop
    const makeupGain = 1.0;

    // Harmonic Warmth: even-order shaping + 240 Hz low-mid body shelf (identity at 0%)
    const warmthAmt = Math.max(0, Math.min(1, Number(warmthBias) || 0));
    const warmthShelf = warmthPeakingCoefs(warmthShelfDb(warmthAmt), WARMTH_SHELF_HZ, 44100);
    let shX1 = 0, shX2 = 0, shY1 = 0, shY2 = 0;

    const dryCopy = new Float32Array(audioDataSize);
    const wetBuf = new Float32Array(audioDataSize);

    // Pre-Emphasis High-Pass (per-circuit: TWEED 95 Hz bass trim, OCTAL/FUZZ 250 Hz sub-mud removal)
    const preHpfAlpha = 1 - Math.exp(-2 * Math.PI * mode.preHpfHz / 44100);
    let preHpfState = 0;

    // Mid-Focus Swept Bandpass / Peaking Pre-Emphasis Filter
    const midFocusAlpha = 1 - Math.exp(-2 * Math.PI * midFocusHz / 44100);
    let midFocusState = 0;

    // Post-Emphasis LPF: per-circuit roll-off (TWEED 9 kHz 1-pole, OCTAL 3.2 kHz steep 2-pole, FUZZ 4.2 kHz 1-pole)
    const postLpfAlpha = 1 - Math.exp(-2 * Math.PI * mode.cutoffHz / 44100);
    let postLpfState = 0;
    let postLpf2State = 0;

    // Topology pre-boost: band-pass hump (difference of two one-poles) around preBoostHz
    const hasPreBoost = mode.preBoostHz > 0 && mode.preBoostDb !== 0;
    const preBoostAmt = hasPreBoost ? Math.pow(10, mode.preBoostDb / 20) - 1 : 0;
    const bandHiAlpha = 1 - Math.exp(-2 * Math.PI * (mode.preBoostHz * 1.6) / 44100);
    const bandLoAlpha = 1 - Math.exp(-2 * Math.PI * (mode.preBoostHz / 1.6) / 44100);
    let bandHiState = 0;
    let bandLoState = 0;

    // Sag envelope follower (fast attack, slow release)
    const sagAttack = 1 - Math.exp(-1 / (0.005 * 44100));
    const sagRelease = 1 - Math.exp(-1 / (0.12 * 44100));
    let sagEnv = 0;

    // DC Offset Correction
    const dcOffsetCorrection = overdriveWaveshape(gainFactor * warmthBias, mode);

    for (let i = 0; i < audioDataSize; i++) {
        const inputSample = audioData[i];

        // 1. High-pass sub-cleaning
        preHpfState += preHpfAlpha * (inputSample - preHpfState);
        const hpSample = inputSample - preHpfState;

        // 2. Mid Focus Boost (concentrates drive energy at swept mid frequency)
        midFocusState += midFocusAlpha * (hpSample - midFocusState);
        let focusedSample = hpSample + (midFocusState * 1.2);

        // 2b. Topology pre-emphasis hump (Klone 900 Hz, Germanium 250 Hz)
        if (hasPreBoost) {
            bandHiState += bandHiAlpha * (focusedSample - bandHiState);
            bandLoState += bandLoAlpha * (focusedSample - bandLoState);
            focusedSample += (bandHiState - bandLoState) * preBoostAmt;
        }

        // 2c. Dynamic sag (spongy compression) - envelope-driven input gain reduction
        let sagGain = 1.0;
        if (sagDepth > 0) {
            const level = Math.abs(focusedSample);
            sagEnv += (level > sagEnv ? sagAttack : sagRelease) * (level - sagEnv);
            sagGain = 1.0 / (1.0 + sagDepth * sagEnv * 2.0);
        }

        // 3. Asymmetric Soft-Clipping Waveshaper
        const biasedSample = (focusedSample * gainFactor * sagGain) + warmthBias;
        const shapedY = overdriveWaveshape(biasedSample, mode);
        let saturated = (shapedY + warmthEvenOrder(shapedY, warmthAmt) - dcOffsetCorrection) * makeupGain;

        // 3b. Parallel clean blend (transient clarity)
        if (mode.cleanBlend > 0) {
            saturated = (saturated * (1.0 - mode.cleanBlend)) + (hpSample * mode.cleanBlend);
        }

        // 4. Post-Emphasis Smoothing
        postLpfState += postLpfAlpha * (saturated - postLpfState);
        let post = postLpfState;
        if (mode.postPoles === 2) {
            postLpf2State += postLpfAlpha * (postLpfState - postLpf2State);
            post = postLpf2State;
        }

        // 5. Separate dry capture from wet processing (blended after RMS calibration)
        dryCopy[i] = inputSample;
        const shelfOut = warmthShelf.b0 * post + warmthShelf.b1 * shX1 + warmthShelf.b2 * shX2 - warmthShelf.a1 * shY1 - warmthShelf.a2 * shY2;
        shX2 = shX1; shX1 = post; shY2 = shY1; shY1 = shelfOut;
        wetBuf[i] = shelfOut;
    }

    // Wet-to-Dry RMS calibration: wet power is matched to dry power before summing
    let pDry = 0, pWet = 0;
    for (let i = 0; i < audioDataSize; i++) {
        pDry += dryCopy[i] * dryCopy[i];
        pWet += wetBuf[i] * wetBuf[i];
    }
    const wetMatch = pWet > 1e-12 ? Math.sqrt(pDry / pWet) : 1.0;

    // Parallel Dry/Wet Blend (Quarter-Sine Equal-Power Law: constant power across the mix sweep)
    for (let i = 0; i < audioDataSize; i++) {
        audioData[i] = (dryCopy[i] * gDry) + (wetBuf[i] * wetMatch * gWet);
    }
}