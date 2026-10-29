export const eqBands = [60, 250, 1000, 4000, 12000];

export function createEQNodes(audioCtx) {
    if (!audioCtx) return [];
    
    const eqNodes = eqBands.map((freq, idx) => {
        let eq = audioCtx.createBiquadFilter();
        if (idx === 0) eq.type = "lowshelf";
        else if (idx === 4) eq.type = "highshelf";
        else eq.type = "peaking";

        eq.frequency.value = freq;
        eq.Q.value = 1.0;
        eq.gain.value = 0;
        return eq;
    });

    // Cascade connect EQ filters serially (Band 1 -> Band 2 -> Band 3 -> Band 4 -> Band 5)
    for (let i = 0; i < eqNodes.length - 1; i++) {
        eqNodes[i].connect(eqNodes[i + 1]);
    }

    return eqNodes;
}

export function updateEQTopology(audioCtx, eqNodes, topology, gainsOrFaders) {
    if (!audioCtx || !eqNodes || eqNodes.length === 0 || !gainsOrFaders) return;
    
    const ANALOG_DRIVE = 1.35; 

    eqNodes.forEach((filter, idx) => {
        const item = gainsOrFaders[idx];
        const rawGain = typeof item === 'number' ? item : (item && item.value !== undefined ? parseFloat(item.value) : 0);
        const drivenGain = rawGain * ANALOG_DRIVE;
        const time = audioCtx.currentTime;
        
        filter.gain.setTargetAtTime(drivenGain, time, 0.02);
        
        let targetQ = 1.0;
        
        switch(topology) {
            case 'api': // American 560 (Proportional Q)
                targetQ = Math.max(0.55, 0.55 + Math.abs(rawGain) * 0.12);
                filter.type = (idx === 0) ? "lowshelf" : (idx === 4) ? "highshelf" : "peaking";
                break;
                
            case 'baxandall': // Bax Active Broad
                targetQ = 0.45;
                filter.type = (idx === 0) ? "lowshelf" : (idx === 4) ? "highshelf" : "peaking";
                break;
                
            case 'pultec': // Pulse Mid-Passive (Asymmetric)
                targetQ = rawGain >= 0 ? 0.75 : 2.2;
                filter.type = (idx === 0) ? "lowshelf" : (idx === 4) ? "highshelf" : "peaking";
                break;
        }
        
        filter.Q.setTargetAtTime(targetQ, time, 0.02);
    });
}
