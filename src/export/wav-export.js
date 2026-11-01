import { applyMasterCeiling, DEFAULT_LIMITER_MODE } from '../dsp/master-limiter.js';

/**
 * WYSIWYG master bus summing. Sums the already-rendered PCM of every audible track (solo-aware,
 * mute-aware) with fader gain + balance pan, applies master gain and a hard ceiling clamp.
 * `entries`: [{ left, right, gain, pan }] where pan is -1..1. Returns { left, right }.
 */
export function mixMasterBus(entries, size, masterGain = 1, limiterMode = DEFAULT_LIMITER_MODE) {
    const left = new Float32Array(size);
    const right = new Float32Array(size);
    for (const { left: l, right: r, gain, pan } of entries) {
        const src = l || r;
        if (!src) continue;
        const sl = l || r;
        const sr = r || l;
        const p = Math.max(-1, Math.min(1, pan || 0));
        const gL = gain * (p > 0 ? Math.cos(p * Math.PI / 2) : 1);
        const gR = gain * (p < 0 ? Math.cos(-p * Math.PI / 2) : 1);
        const n = Math.min(size, sl.length, sr.length);
        for (let i = 0; i < n; i++) {
            left[i] += sl[i] * gL;
            right[i] += sr[i] * gR;
        }
    }
    for (let i = 0; i < size; i++) {
        left[i] = Math.max(-1.0, Math.min(1.0, applyMasterCeiling(left[i] * masterGain, limiterMode)));
        right[i] = Math.max(-1.0, Math.min(1.0, applyMasterCeiling(right[i] * masterGain, limiterMode)));
    }
    return { left, right };
}

export function generateStandaloneWavBlob(audioDataL, audioDataR, audioDataSize) {
    const numChannels = 2;
    const sampleRate = 44100;
    const bitsPerSample = 16;
    const bytesPerSample = bitsPerSample / 8;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = audioDataSize * blockAlign;
    const headerSize = 44;
    const totalSize = headerSize + dataSize;

    const arrayBuffer = new ArrayBuffer(totalSize);
    const view = new DataView(arrayBuffer);

    function writeString(offset, string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

    writeString(0, 'RIFF');
    view.setUint32(4, totalSize - 8, true);
    writeString(8, 'WAVE');

    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);             
    view.setUint16(22, numChannels, true);   
    view.setUint32(24, sampleRate, true);    
    view.setUint32(28, byteRate, true);      
    view.setUint16(32, blockAlign, true);    
    view.setUint16(34, bitsPerSample, true); 

    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < audioDataSize; i++) {
        const sampleL = Math.max(-1.0, Math.min(1.0, audioDataL[i] || 0));
        const sampleR = Math.max(-1.0, Math.min(1.0, audioDataR[i] || 0));
        
        const int16L = sampleL < 0 ? sampleL * 0x8000 : sampleL * 0x7FFF;
        const int16R = sampleR < 0 ? sampleR * 0x8000 : sampleR * 0x7FFF;

        view.setInt16(offset, int16L, true);
        view.setInt16(offset + 2, int16R, true);
        offset += 4;
    }

    return new Blob([arrayBuffer], { type: 'audio/wav' });
}