export function applyOverdrive(audioData, audioDataSize, config) {
    if (!config || !config.enableOverdrive) return;

    const driveNorm = (config.overdriveDrive !== undefined ? config.overdriveDrive : 50) / 100;
    const midFocusHz = config.overdriveTone !== undefined ? config.overdriveTone : 800; // 300 Hz - 2500 Hz
    const warmthBias = config.overdriveWarmth !== undefined ? config.overdriveWarmth : 0.05;
    const wetRatio = (config.overdriveMix !== undefined ? config.overdriveMix : 50) / 100;

    if (wetRatio <= 0.001) return;

    // Expanded Gain Factor: 1.0 (clean) to 25.0 (heavy saturating growl)
    const gainFactor = 1.0 + (driveNorm * 24.0);

    // Automatic Makeup Gain Compensation (prevents simple volume jumps)
    const makeupGain = 1.0 / Math.pow(gainFactor, 0.42);

    // Pre-Emphasis High-Pass (sub-mud removal)
    const preHpfAlpha = 1 - Math.exp(-2 * Math.PI * 250 / 44100);
    let preHpfState = 0;

    // Mid-Focus Swept Bandpass / Peaking Pre-Emphasis Filter
    const midFocusAlpha = 1 - Math.exp(-2 * Math.PI * midFocusHz / 44100);
    let midFocusState = 0;

    // Post-Emphasis Smoothing LPF (scaled dynamically above the mid focus)
    const postLpfCutoff = Math.min(8000, Math.max(3000, midFocusHz * 2.8));
    const postLpfAlpha = 1 - Math.exp(-2 * Math.PI * postLpfCutoff / 44100);
    let postLpfState = 0;

    // DC Offset Correction
    const dcOffsetCorrection = Math.tanh(gainFactor * warmthBias);

    for (let i = 0; i < audioDataSize; i++) {
        const inputSample = audioData[i];

        // 1. High-pass sub-cleaning
        preHpfState += preHpfAlpha * (inputSample - preHpfState);
        const hpSample = inputSample - preHpfState;

        // 2. Mid Focus Boost (concentrates drive energy at swept mid frequency)
        midFocusState += midFocusAlpha * (hpSample - midFocusState);
        const focusedSample = hpSample + (midFocusState * 1.2);

        // 3. Asymmetric Soft-Clipping Waveshaper
        const biasedSample = (focusedSample * gainFactor) + warmthBias;
        const saturated = (Math.tanh(biasedSample) - dcOffsetCorrection) * makeupGain;

        // 4. Post-Emphasis Smoothing
        postLpfState += postLpfAlpha * (saturated - postLpfState);

        // 5. Parallel Dry/Wet Blend
        audioData[i] = (inputSample * (1.0 - wetRatio)) + (postLpfState * wetRatio);
    }
}