import { scaleRootMidi, getNearestScaleFreq } from './data-generators.js';
import { applyReverb } from './reverb-engine.js';
import { createEQNodes } from './eq-engine.js';
import { applyOverdrive } from './overdrive-engine.js';

export class SynthEngine {
    constructor() {
        this.audioCtx = null;
        this.sourceNode = null;
        this.isPlaying = false;
        this.playStartTime = 0;
        
        this.currentBpm = 120;
        this.totalBars = 1;
        this.barDuration = 2.0;
        this.audioDataSize = 88200;
        
        this.audioData = new Float32Array(this.audioDataSize);
        this.audioDataL = new Float32Array(this.audioDataSize);
        this.audioDataR = new Float32Array(this.audioDataSize);
        this.telemetryData = new Float32Array(this.audioDataSize);
        this.currentDataType = 'sdo-quiet';

        this.masterVolVal = 0.8;
        this.masterGainNode = null;
        this._analyser = null;
        this.activeAudioBuffer = null;

        this.eqNodes = [];
        this.enableEQ = true;

        this.reverbState = {
            enable: true,
            mode: 'freeverb',
            decaySec: 2.0,
            dampHz: 6000.0,
            wetRatio: 0.3,
            irPreDelay: 0,
            irEngine: null
        };

        this.dspState = {
            pitchDepth: 0.5,
            filtCutoff: 200,
            filtDepth: 1.0,
            panDepth: 1.0,
            panOffset: 0.0,
            stereoWidth: 1.0,
            monoBass: 140,
            slewAttack: 100,
            slewDecay: 500
        };
    }

    initAudioContext() {
        if (!this.audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContextClass({ sampleRate: 44100 });
            this.eqNodes = createEQNodes(this.audioCtx);

            this.masterGainNode = this.audioCtx.createGain();
            if (this.eqNodes.length > 0) {
                this.eqNodes[this.eqNodes.length - 1].connect(this.masterGainNode);
            }

            /* === [MODULE: ANALYSER ROUTING] START === */
            this._analyser = this.audioCtx.createAnalyser();
            this._analyser.fftSize = 2048;
            this._analyser.smoothingTimeConstant = 0.8;

            // Route Signal Chain: Master Gain -> Analyser -> Speakers
            this.masterGainNode.connect(this._analyser);
            this._analyser.connect(this.audioCtx.destination);
            /* === [MODULE: ANALYSER ROUTING] END === */
        }
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    /**
     * Auto-initializing Getter for Master Analyser Node
     */
    get analyser() {
        this.initAudioContext();
        return this._analyser;
    }

    async generateCosmicData(type, config) {
        this.currentDataType = type || this.currentDataType;
        const audioDataSize = this.audioDataSize;
        const totalBars = this.totalBars;
        const dspState = this.dspState;

        if (config) {
            this.reverbState.enable = config.enableReverb;
            this.reverbState.mode = config.reverbMode || 'freeverb';
            this.reverbState.decaySec = config.reverbDecay;
            this.reverbState.dampHz = config.reverbDamp;
            this.reverbState.wetRatio = config.reverbWet;
            this.reverbState.irPreDelay = config.irPreDelay || 0;
            this.reverbState.irEngine = config.irEngineInstance || null;
        }

        if (this.telemetryData.length !== audioDataSize) {
            this.telemetryData = new Float32Array(audioDataSize);
        }
        const telemetryData = this.telemetryData;
        const audioData = this.audioData;

        let prngSeed = 1337;
        function seededRandom() {
            let t = prngSeed += 0x6D2B79F5;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        }

        const activeScaleKey = (config ? config.scale : 'gMinorPent');
        const tonicMidi = scaleRootMidi[activeScaleKey] || 60;
        const tonicFreq = 440 * Math.pow(2, (tonicMidi - 69) / 12);
        const isMinorMode = (activeScaleKey === 'cMinorPent' || activeScaleKey === 'gMinorPent' || activeScaleKey === 'aMinor' || activeScaleKey === 'dDorian' || activeScaleKey === 'eMinor');
        const modalThirdRatio = isMinorMode ? Math.pow(2, 3/12) : Math.pow(2, 4/12);
        const modalFifthRatio = Math.pow(2, 7/12);

        const isPitchMapped = (config ? config.mapPitch : false);
        const targetPDepth = isPitchMapped ? ((config ? config.pitchDepth : 50) / 100) : 0;
        const octMultiplier = Math.pow(2, (config ? config.pitchRegister : 0));
        const pSnap = isPitchMapped ? ((config ? config.pitchSnap : 0) / 100) : 0;
        const pGlideTau = Math.max(0.0001, (((isPitchMapped ? (config ? config.pitchGlide : 0) : 0)) / 1000) * 0.5);
        const pGlideCoeff = 1 - Math.exp(-1 / (44100 * pGlideTau));

        const isVelMapped = (config ? config.mapVelocity : true);
        const vTopology = (config ? config.velTopology : 'expander');
        const vDepth = isVelMapped ? (config ? config.velDepth : 100) / 100 : 0;
        const rawFloor = isVelMapped ? (config ? config.velFloor : 0) / 100 : 0;
        const vFloor = Math.sqrt(rawFloor);
        const vCurve = isVelMapped ? (config ? config.velCurve : 0) / 100 : 0;
        const vSmoothTau = Math.max(0.0001, (((isVelMapped ? (config ? config.velSmooth : 0) : 0)) / 1000) * 0.5);
        const vSmoothCoeff = 1 - Math.exp(-1 / (44100 * vSmoothTau));

        const isFiltMapped = (config ? config.mapFilter : false);
        const targetFDepth = isFiltMapped ? (config ? config.filtDepth : 100) / 100 : 0;
        const targetFCutoff = isFiltMapped ? (config ? config.filtCutoff : 200) : 20000;
        const fResQ = isFiltMapped ? Math.max(0.5, (config ? config.filtRes : 10) / 10) : 1.0;
        const fMode = (config ? config.filtType : 'lowpass');

        const isDensityMapped = (config ? config.mapDensity : false);
        const dDepth = isDensityMapped ? (config ? config.denseDepth : 75) / 100 : 0;
        const dGridBase = (config ? config.denseGrid : 8);
        const dGateRatio = (config ? config.denseGate : 50) / 100;
        const dThresh = isDensityMapped ? (config ? config.denseThresh : 20) / 100 : 0;

        const isInvertMapped = (config ? config.sculptInvert : false);
        const isSlewMapped = (config ? config.sculptSlew : false);
        const targetSlewAttack = (config ? config.slewAttack : 100);
        const targetSlewDecay = (config ? config.slewDecay : 500);

        const paramSlewAlpha = 1 - Math.exp(-1 / (44100 * 0.02));

        function processInvert(env) {
            return isInvertMapped ? (1.0 - env) : env;
        }

        function processFreq(rawFreq, smoothedObj) {
            let targetF = rawFreq;
            if (pSnap > 0) targetF = targetF * (1 - pSnap) + getNearestScaleFreq(targetF, activeScaleKey) * pSnap;
            if (pGlideTau > 0.0002 && smoothedObj.val !== undefined) {
                smoothedObj.val += (targetF - smoothedObj.val) * pGlideCoeff;
                return smoothedObj.val;
            }
            smoothedObj.val = targetF; 
            return targetF;
        }

        function processVelocity(rawEnv, smoothedObj) {
            if (!isVelMapped) return 1.0;
            let env = Math.max(0, Math.min(1, rawEnv));
            
            if (vTopology === 'saturation') {
                const drive = 1.0 + (Math.max(-0.9, vCurve) * 4.0);
                env = Math.tanh(env * drive) / Math.tanh(drive);
                env = vFloor + (env * vDepth * (1.0 - vFloor));
            } 
            else if (vTopology === 'transient') {
                if (smoothedObj.lastEnv !== undefined) {
                    const delta = Math.max(0, env - smoothedObj.lastEnv);
                    const transientBurst = delta * (1.0 + (vCurve * 3.0));
                    env = env + (transientBurst * vDepth);
                }
                smoothedObj.lastEnv = env;
                env = Math.max(vFloor, Math.min(1.5, env));
            } 
            else if (vTopology === 'expander') {
                if (vCurve < 0) env = Math.pow(env, 1.0 + (vCurve * 0.8));
                else if (vCurve > 0) env = Math.pow(env, 1.0 + (vCurve * 3.5));
                env = vFloor + (env * vDepth * (1.0 - vFloor));
            }

            if (vSmoothTau > 0.0002 && smoothedObj.val !== undefined) {
                smoothedObj.val += (env - smoothedObj.val) * vSmoothCoeff; 
                return smoothedObj.val;
            }
            smoothedObj.val = env; 
            return env;
        }

        function processDensity(sampleIndex, rawEnv) {
            if (!isDensityMapped) return 1.0;
            if (rawEnv < dThresh) return 0.0; 
            
            const ratchetMult = 1 + Math.floor(rawEnv * dDepth * 3);
            const totalSteps = Math.max(1, Math.round(dGridBase * totalBars) * ratchetMult);
            const stepSamples = audioDataSize / totalSteps;
            const posInStep = (sampleIndex % stepSamples) / stepSamples;
            
            const rampLen = Math.min(0.1, 88 / stepSamples); 
            if (posInStep < dGateRatio) {
                let g = 1.0;
                if (posInStep < rampLen) g = posInStep / rampLen;
                else if (posInStep > (dGateRatio - rampLen)) g = (dGateRatio - posInStep) / rampLen;
                return Math.max(0, Math.min(1, g));
            }
            return 0.0;
        }

        function getCutoffHz(rawEnv) {
            if (!isFiltMapped) return 20000;
            const env = Math.max(0, Math.min(1, rawEnv));
            const maxFreq = 20000;
            const dynamicRange = Math.log(maxFreq / dspState.filtCutoff);
            return Math.min(20000, Math.max(20, dspState.filtCutoff * Math.exp(dynamicRange * env * dspState.filtDepth)));
        }

        let svfS1 = 0, svfS2 = 0;
        function applySVF(inSample, cutoffHz) {
            if (!isFiltMapped) return inSample;
            const g = Math.tan(Math.PI * Math.min(0.48, Math.max(0.001, cutoffHz / 44100)));
            const k = 1.0 / fResQ;
            const a1 = 1.0 / (1.0 + g * (g + k));
            const a2 = g * a1;
            const a3 = g * a2;
            const v3 = inSample - svfS2;
            const v1 = a1 * svfS1 + a2 * v3;
            const v2 = svfS2 + a2 * svfS1 + a3 * v3;
            svfS1 = 2.0 * v1 - svfS1;
            svfS2 = 2.0 * v2 - svfS2;
            if (fMode === 'lowpass') return v2;
            if (fMode === 'bandpass') return v1;
            if (fMode === 'highpass') return inSample - k * v1 - v2;
            return v2;
        }

        let lastSlewEnv = undefined;
        function processSlew(rawEnv) {
            if (!isSlewMapped) return rawEnv;
            
            const attackTau = Math.max(0.0001, (dspState.slewAttack / 1000) * 0.5);
            const decayTau = Math.max(0.0001, (dspState.slewDecay / 1000) * 0.5);
            const slewAttackCoeff = 1 - Math.exp(-1 / (44100 * attackTau));
            const slewDecayCoeff = 1 - Math.exp(-1 / (44100 * decayTau));

            if (lastSlewEnv === undefined) lastSlewEnv = rawEnv;
            if (rawEnv > lastSlewEnv) {
                lastSlewEnv += (rawEnv - lastSlewEnv) * slewAttackCoeff;
            } else {
                lastSlewEnv += (rawEnv - lastSlewEnv) * slewDecayCoeff;
            }
            return lastSlewEnv;
        }
        
        if (this.currentDataType === 'sdo-quiet') {
            let walk = 0; 
            let p1 = 0, p2 = 0, p3 = 0;
            const tonicBase = tonicFreq * 0.25 * octMultiplier;
            const s1 = {val: tonicBase}, s2 = {val: tonicBase * modalFifthRatio}, s3 = {val: tonicBase * 4};
            const sVel = {val: 0};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                walk += (seededRandom() - 0.5) * (0.01 / Math.sqrt(totalBars));
                if (walk > 1) walk = 1; if (walk < -1) walk = -1;
                
                const baseEnv = 0.5 + (0.5 * walk);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                
                p1 += (processFreq(tonicBase + (walk * 30 * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq((tonicBase * modalFifthRatio) + (walk * 45 * dspState.pitchDepth * octMultiplier), s2) / 44100) * Math.PI * 2;
                p3 += (processFreq((tonicBase * 4) + (walk * 150 * dspState.pitchDepth * octMultiplier), s3) / 44100) * Math.PI * 2;
                
                const tone = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.4) + (Math.sin(p3) * 0.2); 
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (this.currentDataType === 'sdo-flare') {
            let lastOut = 0, p1 = 0;
            const tonicSub = tonicFreq * 0.125 * octMultiplier;
            const s1 = {val: tonicSub}, sVel = {val: 0};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const white = (seededRandom() * 2 - 1);
                const brown = (lastOut + (0.02 * white)) / 1.02;
                lastOut = brown;
                
                let crackle = 0;
                if (seededRandom() > 0.998) crackle = (seededRandom() > 0.5 ? 1 : -1) * (seededRandom() * 1.5);
                
                const baseEnv = Math.min(1.0, Math.abs(brown));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                
                p1 += (processFreq(tonicSub + (Math.abs(brown) * 250 * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;
                const sub = Math.sin(p1) * 2 * (dspState.pitchDepth > 0 ? 1 : 0);
                
                const amp = ((white * 1.5) + crackle + sub) * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (this.currentDataType === 'sdo-cme') {
            let p1 = 0, p2 = 0;
            const tonicSub = tonicFreq * 0.125 * octMultiplier;
            const s1 = {val: tonicSub}, s2 = {val: tonicSub * modalFifthRatio}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const shockEnv = (t < 0.2) ? (0.1 + 0.3 * t) : (0.1 + 0.9 * Math.exp(-Math.pow(t - 0.45, 2) / (0.02 * totalBars)));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(Math.min(1.0, shockEnv))));

                const f1 = tonicSub * (1.0 + shockEnv * dspState.pitchDepth * 0.7);
                p1 += (processFreq(f1, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(f1 * modalFifthRatio, s2) / 44100) * Math.PI * 2;

                const plasmaNoise = (seededRandom() * 2 - 1) * 0.25 * shockEnv;
                const tone = (Math.sin(p1) * 0.7) + (Math.sin(p2) * 0.3) + plasmaNoise;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (this.currentDataType === 'pulsar-vela' || this.currentDataType === 'pulsar-crab') {
            const hz = this.currentDataType === 'pulsar-vela' ? 11 : 30;
            const interval = Math.floor(44100 / hz);
            let p1 = 0, p2 = 0;
            const tonicLow = tonicFreq * 0.25 * octMultiplier;
            const tonicMid = tonicFreq * 0.75 * octMultiplier;
            const s1 = {val: tonicLow}, s2 = {val: tonicMid}, sVel = {val: 0};
            
            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const pos = i % interval;
                const baseEnv = Math.max(0, 1 - (pos / (this.currentDataType === 'pulsar-vela' ? 1500 : 800)));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                
                p1 += (processFreq(tonicLow + (rawEnv * 120 * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(tonicMid + (rawEnv * 450 * dspState.pitchDepth * octMultiplier), s2) / 44100) * Math.PI * 2;
                
                const toneBed = ((seededRandom() * 2 - 1) * 0.2) + (Math.sin(p1) * 0.4) + (Math.sin(p2) * 0.15); 
                const amp = toneBed * rawEnv * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (this.currentDataType === 'magnetar-sgr') {
            let p1 = 0, p2 = 0;
            const qpoFundamental = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: qpoFundamental}, s2 = {val: qpoFundamental * 2.5}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const burstEnv = Math.exp(-t * (4.0 / Math.sqrt(totalBars)));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(Math.max(0.05, burstEnv))));

                p1 += (processFreq(qpoFundamental * (1.0 + burstEnv * dspState.pitchDepth * 0.4), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(qpoFundamental * 2.5, s2) / 44100) * Math.PI * 2;

                const initialFlash = (i < 300) ? ((seededRandom() * 2 - 1) * 1.8) : 0;
                const ringing = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.35);
                const tone = (ringing * burstEnv) + initialFlash;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (this.currentDataType.startsWith('ligo')) {
            let phase = 0;
            const topFreq = this.currentDataType === 'ligo-chirp' ? 400 : 800; 
            const baseF = tonicFreq * 0.125 * octMultiplier;
            const s1 = {val: baseF}, sVel = {val: 0};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize; 
                const baseEnv = t;
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                
                const sweepAmount = Math.pow(t, 4) * topFreq * octMultiplier;
                phase += (processFreq(baseF + (sweepAmount * dspState.pitchDepth), s1) / 44100) * Math.PI * 2;
                
                const tone = (Math.sin(phase) * 0.7) + (Math.sin(phase / 2) * 0.3);
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv); 
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (this.currentDataType === 'exo-trappist') {
            let p1 = 0, p2 = 0, p3 = 0;
            const rootChord = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: rootChord}, s2 = {val: rootChord * modalThirdRatio}, s3 = {val: rootChord * modalFifthRatio}, sVel = {val: 1};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize; 
                let baseEnv = 1.0;
                const bottomWidth = 0.2, slopeWidth = 0.05;
                const midStart = 0.5 - (bottomWidth/2), midEnd = 0.5 + (bottomWidth/2);
                
                if (t > midStart && t < midEnd) baseEnv = 0.1;
                else if (t > (midStart - slopeWidth) && t <= midStart) baseEnv = 1.0 - ((t-(midStart - slopeWidth))/slopeWidth)*0.9;
                else if (t >= midEnd && t < (midEnd + slopeWidth)) baseEnv = 0.1 + ((t-midEnd)/slopeWidth)*0.9;
                
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                const bendFactor = 1.0 - ((1.0 - rawEnv) * dspState.pitchDepth * 0.75);
                
                p1 += (processFreq(rootChord * bendFactor, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(rootChord * modalThirdRatio * bendFactor, s2) / 44100) * Math.PI * 2;
                p3 += (processFreq(rootChord * modalFifthRatio * bendFactor, s3) / 44100) * Math.PI * 2;
                
                const tone = (Math.sin(p1) * 0.5) + (Math.sin(p2) * 0.25) + (Math.sin(p3) * 0.25);
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (this.currentDataType === 'exo-kepler') {
            let p1 = 0, p2 = 0;
            const tonicKepler = tonicFreq * octMultiplier;
            const s1 = {val: tonicKepler}, s2 = {val: tonicKepler * modalThirdRatio}, sVel = {val: 1};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                let baseEnv = 1.0;
                const bottomWidth = 0.02, slopeWidth = 0.15;
                const midStart = 0.5 - (bottomWidth/2), midEnd = 0.5 + (bottomWidth/2);
                
                if (t > midStart && t < midEnd) baseEnv = 0.1;
                else if (t > (midStart - slopeWidth) && t <= midStart) baseEnv = 1.0 - ((t-(midStart - slopeWidth))/slopeWidth)*0.9;
                else if (t >= midEnd && t < (midEnd + slopeWidth)) baseEnv = 0.1 + ((t-midEnd)/slopeWidth)*0.9;
                
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                const white = (seededRandom() * 2 - 1) * 0.15; 
                const smoothWhite = (white + (seededRandom() * 2 - 1) * 0.15) * 0.5;
                const bendFactor = 1.0 - ((1.0 - rawEnv) * dspState.pitchDepth * 0.85);
                
                p1 += (processFreq(tonicKepler * bendFactor, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(tonicKepler * modalThirdRatio * bendFactor, s2) / 44100) * Math.PI * 2;
                const shimmer = (Math.sin(p1) * 0.28) + (Math.sin(p2) * 0.12); 
                
                const tone = smoothWhite + shimmer;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (this.currentDataType === 'exo-wasp') {
            let p1 = 0, p2 = 0;
            const tonicWasp = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: tonicWasp}, s2 = {val: tonicWasp * modalFifthRatio}, sVel = {val: 1};

            for (let i = 0; i < audioDataSize; i++) {
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const phaseCurve = 0.82 + 0.18 * Math.cos(2 * Math.PI * t);
                const inTransit = (t >= 0.44 && t <= 0.56);
                const transitDip = inTransit ? (0.65 * Math.sin(Math.PI * (t - 0.44) / 0.12)) : 0.0;
                const baseEnv = Math.max(0.08, phaseCurve - transitDip);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                const bendFactor = 1.0 - ((1.0 - rawEnv) * dspState.pitchDepth * 0.65);
                p1 += (processFreq(tonicWasp * bendFactor, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(tonicWasp * modalFifthRatio * bendFactor, s2) / 44100) * Math.PI * 2;

                const warmTone = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.3);
                const amp = warmTone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (this.currentDataType === 'cmb-planck') {
            let p1 = 0, p2 = 0, p3 = 0;
            const tonicCMB = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: tonicCMB}, s2 = {val: tonicCMB * 2.5}, s3 = {val: tonicCMB * 3.6}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const acousticDrift = 0.5 + 0.1 * Math.sin(2 * Math.PI * t * 1.5) + 0.05 * (seededRandom() - 0.5);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(acousticDrift)));

                p1 += (processFreq(tonicCMB + (acousticDrift * 15 * dspState.pitchDepth), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq((tonicCMB * 2.5) + (acousticDrift * 25 * dspState.pitchDepth), s2) / 44100) * Math.PI * 2;
                p3 += (processFreq((tonicCMB * 3.6) + (acousticDrift * 40 * dspState.pitchDepth), s3) / 44100) * Math.PI * 2;

                const pinkHiss = (seededRandom() * 2 - 1) * 0.06;
                const tone = (Math.sin(p1) * 0.45) + (Math.sin(p2) * 0.3) + (Math.sin(p3) * 0.2) + pinkHiss;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (this.currentDataType === 'voyager-plasma') {
            let p1 = 0, p2 = 0;
            const tonicPlasma = tonicFreq * octMultiplier;
            const s1 = {val: tonicPlasma}, s2 = {val: tonicPlasma * 1.5}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const whistleSweep = 1.0 + (0.6 * t) + (0.015 * Math.sin(i * 0.003));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(0.4 + 0.6 * Math.sin(Math.PI * t))));

                const f1 = tonicPlasma * whistleSweep * (1.0 + (t * dspState.pitchDepth * 0.5));
                p1 += (processFreq(f1, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(f1 * 1.5, s2) / 44100) * Math.PI * 2;

                const cosmicHiss = (seededRandom() * 2 - 1) * 0.04;
                const tone = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.25) + cosmicHiss;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (this.currentDataType === 'smbh-perseus') {
            let p1 = 0, p2 = 0;
            const subDrone = tonicFreq * 0.0625 * octMultiplier;
            const s1 = {val: subDrone}, s2 = {val: subDrone * 2.0}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const ripple = 0.5 + 0.5 * Math.sin(2 * Math.PI * t * (2.0 * totalBars));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(ripple)));

                p1 += (processFreq(subDrone + (ripple * 8 * dspState.pitchDepth), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq((subDrone * 2.0) + (ripple * 16 * dspState.pitchDepth), s2) / 44100) * Math.PI * 2;

                const cavernAir = (seededRandom() * 2 - 1) * 0.05 * ripple;
                const tone = (Math.sin(p1) * 0.75) + (Math.sin(p2) * 0.3) + cavernAir;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (this.currentDataType === 'frb-repeater') {
            let p1 = 0;
            const tonicFRB = tonicFreq * octMultiplier;
            const s1 = {val: tonicFRB}, sVel = {val: 0};
            const burstsPerPhrase = Math.max(2, Math.round(4 * totalBars));

            for (let i = 0; i < audioDataSize; i++) {
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const burstCycle = (t * burstsPerPhrase) % 1.0;
                const burstEnv = Math.exp(-burstCycle * 14.0);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(Math.max(0.01, burstEnv))));

                const dispersionRatio = 1.0 + (1.8 * Math.exp(-burstCycle * 8.0) * (dspState.pitchDepth > 0 ? dspState.pitchDepth : 0.5));
                p1 += (processFreq(tonicFRB * dispersionRatio, s1) / 44100) * Math.PI * 2;

                const radioStatic = (seededRandom() * 2 - 1) * 0.1 * burstEnv;
                const tone = (Math.sin(p1) * 0.85 + radioStatic) * burstEnv;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (this.currentDataType === 'quasar-3c273') {
            let p1 = 0, p2 = 0;
            const tonicQuasar = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: tonicQuasar}, s2 = {val: tonicQuasar * modalFifthRatio}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const flicker = 0.55 + 0.3 * Math.sin(2 * Math.PI * t * 3.5) + 0.15 * (seededRandom() - 0.5);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(Math.max(0.05, Math.min(1.0, flicker)))));

                const f1 = tonicQuasar * (1.0 + (flicker * dspState.pitchDepth * 0.4));
                p1 += (processFreq(f1, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(f1 * modalFifthRatio, s2) / 44100) * Math.PI * 2;

                const relativisticChirp = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.35);
                const amp = relativisticChirp * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        let max = 0.001;
        for (let i = 0; i < audioDataSize; i++) {
            if (Math.abs(audioData[i]) > max) max = Math.abs(audioData[i]);
        }
        for (let i = 0; i < audioDataSize; i++) {
            audioData[i] = (audioData[i] / max) * 0.8;
        }

        applyOverdrive(audioData, audioDataSize, config);

        this.applyStereoPan(config);

        // Render Reverb Engine (Dual Mode: Freeverb or OpenAIR IR Convolution)
        if (this.reverbState.enable && this.reverbState.wetRatio > 0.001) {
            if (this.reverbState.mode === 'ir' && this.reverbState.irEngine && this.reverbState.irEngine.isLoaded) {
                await this.reverbState.irEngine.renderConvolution(
                    this.audioDataL,
                    this.audioDataR,
                    this.audioDataSize,
                    this.reverbState.irPreDelay,
                    this.reverbState.wetRatio
                );
            } else {
                applyReverb(
                    this.audioDataL, this.audioDataR, this.audioDataSize,
                    this.reverbState.enable, this.reverbState.decaySec,
                    this.reverbState.dampHz, this.reverbState.wetRatio
                );
            }
        }

        // Phrase Tail Wrapping for Seamless Loop
        const M = Math.min(1024, Math.floor(this.audioDataSize / 4));
        const headL = new Float32Array(M);
        const headR = new Float32Array(M);
        const tailL = new Float32Array(M);
        const tailR = new Float32Array(M);

        for (let i = 0; i < M; i++) {
            headL[i] = this.audioDataL[i];
            headR[i] = this.audioDataR[i];
            tailL[i] = this.audioDataL[this.audioDataSize - M + i];
            tailR[i] = this.audioDataR[this.audioDataSize - M + i];
        }

        for (let i = 0; i < M; i++) {
            const a = i / M;
            const wIn = Math.sin(0.5 * Math.PI * a);
            const wOut = Math.cos(0.5 * Math.PI * a);

            this.audioDataL[i] = headL[i] * wIn + tailL[i] * wOut;
            this.audioDataR[i] = headR[i] * wIn + tailR[i] * wOut;
        }

        const startValL = this.audioDataL[0];
        const startValR = this.audioDataR[0];

        for (let i = 0; i < M; i++) {
            const a = i / M;
            const wIn = Math.sin(0.5 * Math.PI * a);
            const wOut = Math.cos(0.5 * Math.PI * a);

            const tailIdx = this.audioDataSize - M + i;
            this.audioDataL[tailIdx] = tailL[i] * wOut + startValL * wIn;
            this.audioDataR[tailIdx] = tailR[i] * wOut + startValR * wIn;
        }
    }

    applyStereoPan(config) {
        if (this.audioDataL.length !== this.audioDataSize) {
            this.audioDataL = new Float32Array(this.audioDataSize);
            this.audioDataR = new Float32Array(this.audioDataSize);
        this.telemetryData = new Float32Array(this.audioDataSize);
        }

        const isPanMapped = config ? config.mapPan : true;
        const targetPanDepth = isPanMapped ? ((config ? config.panDepth : 100) / 100) : 0;
        const targetPanOffset = isPanMapped ? ((config ? config.panOffset : 0) / 100) : 0;
        const mode = config ? config.panMode : 'data';

        const targetWidthRatio = (config ? config.stereoWidth : 100) / 100;
        const targetCrossoverHz = config ? config.monoBass : 140;
        const paramSlewAlpha = 1 - Math.exp(-1 / (44100 * 0.02));

        for (let i = 0; i < this.audioDataSize; i++) {
            this.dspState.panDepth += (targetPanDepth - this.dspState.panDepth) * paramSlewAlpha;
            this.dspState.panOffset += (targetPanOffset - this.dspState.panOffset) * paramSlewAlpha;

            const monoSample = this.audioData[i];
            let mod = 0;

            if (isPanMapped) {
                const t = i / this.audioDataSize;
                if (mode === 'transit') mod = (t * 2) - 1;
                else if (mode === 'orbit') mod = Math.sin(2 * Math.PI * t * this.totalBars);
                else if (mode === 'data') mod = (Math.abs(monoSample) * 2) - 1;
            }

            const panPos = Math.max(-1.0, Math.min(1.0, this.dspState.panOffset + (mod * this.dspState.panDepth)));
            const angle = (panPos + 1.0) * (Math.PI / 4);
            this.audioDataL[i] = monoSample * Math.cos(angle);
            this.audioDataR[i] = monoSample * Math.sin(angle);
        }

        let lowL = 0, lowR = 0;
        for (let i = 0; i < this.audioDataSize; i++) {
            this.dspState.stereoWidth += (targetWidthRatio - this.dspState.stereoWidth) * paramSlewAlpha;
            this.dspState.monoBass += (targetCrossoverHz - this.dspState.monoBass) * paramSlewAlpha;

            let l = this.audioDataL[i];
            let r = this.audioDataR[i];

            if (this.dspState.monoBass > 0) {
                const alpha = (1 - Math.exp(-2 * Math.PI * this.dspState.monoBass / 44100));
                lowL += alpha * (l - lowL);
                lowR += alpha * (r - lowR);

                const monoLow = 0.5 * (lowL + lowR);
                l = monoLow + (l - lowL);
                r = monoLow + (r - lowR);
            }

            const mid = 0.5 * (l + r);
            const side = 0.5 * (l - r);
            const expandedSide = side * this.dspState.stereoWidth;

            this.audioDataL[i] = mid + expandedSide;
            this.audioDataR[i] = mid - expandedSide;
        }

        // Global Anti-Alias & Highpass Filtering
        let hpfS1L = 0, hpfS2L = 0, hpfS1R = 0, hpfS2R = 0;
        let lpfS1L = 0, lpfS2L = 0, lpfS1R = 0, lpfS2R = 0;

        const gH = Math.tan(Math.PI * (25 / 44100));
        const kH = 1.414;
        const a1H = 1.0 / (1.0 + gH * (gH + kH));
        const a2H = gH * a1H;
        const a3H = gH * a2H;

        const gL = Math.tan(Math.PI * Math.min(0.48, 16000 / 44100));
        const kL = 1.414;
        const a1L = 1.0 / (1.0 + gL * (gL + kL));
        const a2L = gL * a1L;
        const a3L = gL * a2L;

        for (let i = 0; i < this.audioDataSize; i++) {
            let l = this.audioDataL[i];
            let r = this.audioDataR[i];

            const v3HL = l - hpfS2L;
            const v1HL = a1H * hpfS1L + a2H * v3HL;
            const v2HL = hpfS2L + a2H * hpfS1L + a3H * v3HL;
            hpfS1L = 2.0 * v1HL - hpfS1L;
            hpfS2L = 2.0 * v2HL - hpfS2L;
            l = l - kH * v1HL - v2HL;

            const v3HR = r - hpfS2R;
            const v1HR = a1H * hpfS1R + a2H * v3HR;
            const v2HR = hpfS2R + a2H * hpfS1R + a3H * v3HR;
            hpfS1R = 2.0 * v1HR - hpfS1R;
            hpfS2R = 2.0 * v2HR - hpfS2R;
            r = r - kH * v1HR - v2HR;

            const v3LL = l - lpfS2L;
            const v1LL = a1L * lpfS1L + a2L * v3LL;
            const v2LL = lpfS2L + a2L * lpfS1L + a3L * v3LL;
            lpfS1L = 2.0 * v1LL - lpfS1L;
            lpfS2L = 2.0 * v2LL - lpfS2L;
            l = v2LL;

            const v3LR = r - lpfS2R;
            const v1LR = a1L * lpfS1R + a2L * v3LR;
            const v2LR = lpfS2R + a2L * lpfS1R + a3L * v3LR;
            lpfS1R = 2.0 * v1LR - lpfS1R;
            lpfS2R = 2.0 * v2LR - lpfS2R;
            r = v2LR;

            this.audioDataL[i] = Math.max(-1.0, Math.min(1.0, l));
            this.audioDataR[i] = Math.max(-1.0, Math.min(1.0, r));
        }
    }

    setMasterVolume(valPercent) {
        this.masterVolVal = valPercent / 100;
        if (this.masterGainNode && this.audioCtx) {
            this.masterGainNode.gain.setValueAtTime(0.2 * this.masterVolVal, this.audioCtx.currentTime);
        }
    }

    start() {
        this.initAudioContext();
        if (this.isPlaying && this.sourceNode && this.activeAudioBuffer && this.activeAudioBuffer.length === this.audioDataSize) {
            this.activeAudioBuffer.getChannelData(0).set(this.audioDataL);
            this.activeAudioBuffer.getChannelData(1).set(this.audioDataR);
            return;
        }

        if (this.sourceNode) {
            try { this.sourceNode.stop(); } catch(e) {}
            this.sourceNode = null;
        }

        this.activeAudioBuffer = this.audioCtx.createBuffer(2, this.audioDataSize, 44100);
        this.activeAudioBuffer.getChannelData(0).set(this.audioDataL);
        this.activeAudioBuffer.getChannelData(1).set(this.audioDataR);

        this.sourceNode = this.audioCtx.createBufferSource();
        this.sourceNode.buffer = this.activeAudioBuffer;
        this.sourceNode.loop = true;

        this.masterGainNode.gain.setValueAtTime(0.2 * this.masterVolVal, this.audioCtx.currentTime);

        if (this.enableEQ && this.eqNodes.length > 0) {
            this.sourceNode.connect(this.eqNodes[0]);
        } else {
            this.sourceNode.connect(this.masterGainNode);
        }

        this.playStartTime = this.audioCtx.currentTime;
        this.sourceNode.start();
        this.isPlaying = true;
    }

    stop() {
        this.isPlaying = false;
        if (this.sourceNode) {
            try { this.sourceNode.stop(); } catch(e) {}
            this.sourceNode = null;
        }
        this.activeAudioBuffer = null;
    }
}