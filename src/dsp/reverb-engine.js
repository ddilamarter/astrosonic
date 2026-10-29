export function applyReverb(audioDataL, audioDataR, audioDataSize, enableReverb, reverbDecaySec, reverbDampHz, reverbWetRatio) {
    if (!enableReverb || reverbWetRatio <= 0.001) return;

    const N = audioDataSize;
    const roomSizeNorm = Math.min(0.98, Math.max(0.1, reverbDecaySec / 10.0));
    const feedback = 0.70 + (roomSizeNorm * 0.28);
    const dampFactor = Math.max(0.05, Math.min(0.95, 1.0 - Math.exp(-2 * Math.PI * reverbDampHz / 44100.0)));

    const combsL = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
    const combsR = [1139, 1211, 1300, 1379, 1445, 1514, 1580, 1640];
    const allpassL = [225, 341, 441, 556];
    const allpassR = [248, 364, 464, 579];

    const outL = new Float32Array(N);
    const outR = new Float32Array(N);

    for (let k = 0; k < combsL.length; k++) {
        const dLen = combsL[k];
        const buf = new Float32Array(dLen);
        let idx = 0;
        let filterStore = 0.0;
        for (let i = 0; i < N; i++) {
            const output = buf[idx];
            filterStore = (output * (1.0 - dampFactor)) + (filterStore * dampFactor);
            buf[idx] = audioDataL[i] + (filterStore * feedback);
            outL[i] += output;
            idx = (idx + 1) % dLen;
        }
    }

    for (let k = 0; k < combsR.length; k++) {
        const dLen = combsR[k];
        const buf = new Float32Array(dLen);
        let idx = 0;
        let filterStore = 0.0;
        for (let i = 0; i < N; i++) {
            const output = buf[idx];
            filterStore = (output * (1.0 - dampFactor)) + (filterStore * dampFactor);
            buf[idx] = audioDataR[i] + (filterStore * feedback);
            outR[i] += output;
            idx = (idx + 1) % dLen;
        }
    }

    for (let k = 0; k < allpassL.length; k++) {
        const dLen = allpassL[k];
        const buf = new Float32Array(dLen);
        let idx = 0;
        for (let i = 0; i < N; i++) {
            const bufOut = buf[idx];
            const inVal = outL[i];
            buf[idx] = inVal + (bufOut * 0.5);
            outL[i] = bufOut - (inVal * 0.5);
            idx = (idx + 1) % dLen;
        }
    }

    for (let k = 0; k < allpassR.length; k++) {
        const dLen = allpassR[k];
        const buf = new Float32Array(dLen);
        let idx = 0;
        for (let i = 0; i < N; i++) {
            const bufOut = buf[idx];
            const inVal = outR[i];
            buf[idx] = inVal + (bufOut * 0.5);
            outR[i] = bufOut - (inVal * 0.5);
            idx = (idx + 1) % dLen;
        }
    }

    const scale = 0.12;
    for (let i = 0; i < N; i++) {
        audioDataL[i] = (audioDataL[i] * (1.0 - reverbWetRatio)) + (outL[i] * scale * reverbWetRatio);
        audioDataR[i] = (audioDataR[i] * (1.0 - reverbWetRatio)) + (outR[i] * scale * reverbWetRatio);
    }
}