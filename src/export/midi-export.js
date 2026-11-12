import { scaleRootMidi, scalePitchClasses } from '../constants/scaleConstants.js';

function toVLQ(n) {
    const bytes = [];
    bytes.push(n & 0x7F);
    n >>= 7;
    while (n > 0) {
        bytes.unshift((n & 0x7F) | 0x80);
        n >>= 7;
    }
    return bytes;
}

/**
 * Snap a raw MIDI pitch to the nearest note in the selected scale/mode.
 */
function snapToScale(midiNote, scaleKey, snapRatio) {
    if (snapRatio <= 0) return midiNote;
    const allowedPcs = scalePitchClasses[scaleKey] || [0, 2, 4, 5, 7, 9, 11];
    const semitone = ((midiNote % 12) + 12) % 12;

    let minDiff = 999;
    let bestPc = semitone;
    for (const pc of allowedPcs) {
        let diff = pc - semitone;
        if (diff > 6) diff -= 12;
        if (diff < -6) diff += 12;
        if (Math.abs(diff) < minDiff) {
            minDiff = Math.abs(diff);
            bestPc = pc;
        }
    }

    const snappedNote = midiNote + (bestPc - semitone);
    return Math.round(midiNote * (1 - snapRatio) + snappedNote * snapRatio);
}

/**
 * Generate a Standard MIDI File (SMF Type 0) Data URI from normalized celestial telemetry.
 *
 * @param {Float32Array} telemetryData - Normalized [0.0 - 1.0] astrophysical data stream
 * @param {number} dataLength - Length of telemetry array
 * @param {Object} config - Consolidated configuration snapshot
 * @param {number} totalBars - Phrase length in bars
 * @param {number} currentBpm - Tempo in BPM
 * @returns {string} Base64 MIDI Data URI
 */
export function generateStandaloneMidiUri(telemetryData, dataLength, config, totalBars, currentBpm) {
    const activeScaleKey = config.scale || 'gMinorPent';
    const octShift = config.pitchRegister || 0;
    const baseRoot = (scaleRootMidi[activeScaleKey] || 60) + (octShift * 12);

    const isDensityMapped = Boolean(config.mapDensity);
    const dGridBase = isDensityMapped ? (config.denseGrid || 8) : 8;
    const totalSteps = Math.max(1, Math.round(dGridBase * totalBars));
    const dThresh = isDensityMapped ? ((config.denseThresh || 20) / 100) : 0;
    const dGateRatio = Math.max(0.1, Math.min(0.95, (config.denseGate || 50) / 100));

    const stepSamples = Math.max(1, Math.floor(dataLength / totalSteps));
    const ticksPerQuarter = 480;
    const stepTicks = Math.round((ticksPerQuarter * 4) / dGridBase);
    const noteDurationTicks = Math.max(20, Math.round(stepTicks * dGateRatio));
    const restTicksAfterNote = stepTicks - noteDurationTicks;

    const mpq = Math.round(60000000 / currentBpm);

    // Track Header: Tempo Meta Event (0x51) & Time Signature 4/4 (0x58)
    const trackBytes = [
        0x00, 0xFF, 0x51, 0x03, (mpq >> 16) & 0xFF, (mpq >> 8) & 0xFF, mpq & 0xFF,
        0x00, 0xFF, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08
    ];

    let pendingDelta = 0;

    for (let s = 0; s < totalSteps; s++) {
        // Sample window average from raw telemetry to avoid single-point aliasing
        let sum = 0;
        const startIdx = s * stepSamples;
        const windowSize = Math.min(32, stepSamples);
        for (let j = 0; j < windowSize; j++) {
            sum += Math.abs(telemetryData[startIdx + j] || 0);
        }
        let telemetryVal = Math.max(0.0, Math.min(1.0, sum / windowSize));

        // Invert polarity if sculpting invert is enabled
        if (config.sculptInvert) {
            telemetryVal = 1.0 - telemetryVal;
        }

        // Density gating threshold check
        if (isDensityMapped && telemetryVal < dThresh) {
            pendingDelta += stepTicks;
            continue;
        }

        // Velocity Calculation
        let vel = 100;
        if (config.mapVelocity) {
            const vDepth = (config.velDepth ?? 100) / 100;
            const vFloor = (config.velFloor ?? 0) / 100;
            const mappedVel = vFloor + (telemetryVal * vDepth * (1.0 - vFloor));
            vel = Math.max(1, Math.min(127, Math.round(mappedVel * 127)));
        }

        // Pitch Calculation: Scaled by pitchDepth & snapped to active musical scale
        let noteMidi = baseRoot;
        if (config.mapPitch) {
            const pitchDepth = (config.pitchDepth ?? 50) / 100;
            const pitchSnap = (config.pitchSnap ?? 0) / 100;
            const semitoneOffset = Math.round((telemetryVal - 0.5) * 24 * pitchDepth);
            const rawMidi = Math.max(21, Math.min(108, baseRoot + semitoneOffset));
            noteMidi = snapToScale(rawMidi, activeScaleKey, pitchSnap);
        }

        // Note On (Channel 0, Note, Vel)
        trackBytes.push(...toVLQ(pendingDelta), 0x90, noteMidi & 0x7F, vel & 0x7F);

        // Note Off (Channel 0, Note, 0)
        trackBytes.push(...toVLQ(noteDurationTicks), 0x80, noteMidi & 0x7F, 0x00);

        pendingDelta = restTicksAfterNote;
    }

    // End of Track Meta Event (0xFF 0x2F 0x00)
    trackBytes.push(...toVLQ(pendingDelta), 0xFF, 0x2F, 0x00);

    const trackLen = trackBytes.length;
    const fullFile = new Uint8Array([
        0x4D, 0x54, 0x68, 0x64, // 'MThd'
        0x00, 0x00, 0x00, 0x06, // Header length (6 bytes)
        0x00, 0x00,             // Format 0 (single track)
        0x00, 0x01,             // 1 track
        (ticksPerQuarter >> 8) & 0xFF, ticksPerQuarter & 0xFF,
        0x4D, 0x54, 0x72, 0x6B, // 'MTrk'
        (trackLen >> 24) & 0xFF, (trackLen >> 16) & 0xFF, (trackLen >> 8) & 0xFF, trackLen & 0xFF,
        ...trackBytes
    ]);

    let binary = '';
    for (let i = 0; i < fullFile.length; i++) {
        binary += String.fromCharCode(fullFile[i]);
    }
    return 'data:audio/midi;base64,' + btoa(binary);
}
