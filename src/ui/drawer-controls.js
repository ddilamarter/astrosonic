import { IREngine } from '../dsp/ir-engine.js';

export class DrawerControls {
    constructor(onConfigChange) {
        this.onConfigChange = onConfigChange;
        this.irEngine = new IREngine();
        this.init();
    }

    async init() {
        this.bindSliderResets();
        this.bindLibrarySearch();
        this.bindDrawerToggles();
        this.bindReverbControls();
        this.bindOverdriveControls();
        await this.bindIRControls();
    }

    bindSliderResets() {
        document.querySelectorAll('input[type="range"]').forEach(slider => {
            slider.addEventListener('dblclick', () => {
                slider.value = slider.defaultValue;
                slider.dispatchEvent(new Event('input', { bubbles: true }));
            });
        });
    }

    bindLibrarySearch() {
        const searchInput = document.getElementById('librarySearch');
        if (!searchInput) return;

        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase().trim();
            document.querySelectorAll('.dataset-group').forEach(group => {
                let anyVisible = false;
                group.querySelectorAll('.dataset-item').forEach(item => {
                    const title = item.querySelector('.dataset-title').innerText.toLowerCase();
                    const desc = item.querySelector('.dataset-desc').innerText.toLowerCase();
                    const matches = (term === '' || title.includes(term) || desc.includes(term));
                    item.style.display = matches ? 'block' : 'none';
                    if (matches) anyVisible = true;
                });
                if (term !== '') {
                    group.open = anyVisible;
                    group.style.display = anyVisible ? 'block' : 'none';
                } else {
                    group.open = true;
                    group.style.display = 'block';
                }
            });
        });
    }

    bindDrawerToggles() {
        const toggleMap = [
            { checkId: 'mapPitch', drawerId: 'pitchDrawer', badgeId: 'pitchActiveBadge' },
            { checkId: 'mapVelocity', drawerId: 'velocityDrawer', badgeId: 'velActiveBadge' },
            { checkId: 'mapFilter', drawerId: 'filterDrawer', badgeId: 'filterActiveBadge' },
            { checkId: 'enableOverdrive', drawerId: 'overdriveDrawer', badgeId: 'overdriveActiveBadge' },
            { checkId: 'enableEQ', drawerId: 'eqDrawer', badgeId: 'eqActiveBadge' },
            { checkId: 'enableReverb', drawerId: 'reverbDrawer', badgeId: 'reverbActiveBadge' },
            { checkId: 'mapDensity', drawerId: 'densityDrawer', badgeId: 'densityActiveBadge' },
            { checkId: 'mapPan', drawerId: 'panDrawer', badgeId: 'panActiveBadge' },
            { checkId: 'sculptSlew', drawerId: 'slewDrawer', badgeId: 'slewActiveBadge' }
        ];

        toggleMap.forEach(({ checkId, drawerId, badgeId }) => {
            const checkbox = document.getElementById(checkId);
            const drawer = document.getElementById(drawerId);
            const badge = document.getElementById(badgeId);

            if (checkbox) {
                checkbox.addEventListener('change', () => {
                    if (drawer) drawer.classList.toggle('open', checkbox.checked);
                    if (badge) {
                        badge.innerText = checkbox.checked ? "Active" : "Off";
                        badge.style.color = checkbox.checked ? "var(--accent)" : "var(--text-muted)";
                    }
                    if (this.onConfigChange) this.onConfigChange();
                });
            }
        });
    }

    bindOverdriveControls() {
        const drive = document.getElementById('overdriveDrive');
        const tone = document.getElementById('overdriveTone');
        const warmth = document.getElementById('overdriveWarmth');
        const mix = document.getElementById('overdriveMix');

        const driveBadge = document.getElementById('overdriveDriveBadge');
        const toneBadge = document.getElementById('overdriveToneBadge');
        const warmthBadge = document.getElementById('overdriveWarmthBadge');
        const mixBadge = document.getElementById('overdriveMixBadge');

        if (drive && driveBadge) drive.addEventListener('input', (e) => driveBadge.innerText = `${e.target.value}%`);
        if (tone && toneBadge) tone.addEventListener('input', (e) => toneBadge.innerText = `${e.target.value} Hz`);
        if (warmth && warmthBadge) warmth.addEventListener('input', (e) => warmthBadge.innerText = `${e.target.value}%`);
        if (mix && mixBadge) mix.addEventListener('input', (e) => mixBadge.innerText = `${e.target.value}%`);
    }

    bindReverbControls() {
        const reverbPreset = document.getElementById('reverbPreset');
        const reverbDecay = document.getElementById('reverbDecay');
        const reverbDamp = document.getElementById('reverbDamp');
        const reverbWet = document.getElementById('reverbWet');

        const decayBadge = document.getElementById('reverbDecayBadge');
        const dampBadge = document.getElementById('reverbDampBadge');
        const wetBadge = document.getElementById('reverbWetBadge');

        if (reverbPreset) {
            reverbPreset.addEventListener('change', (e) => {
                const preset = e.target.value;
                if (preset === 'station') {
                    if (reverbDecay) reverbDecay.value = 20;
                    if (reverbDamp) reverbDamp.value = 6000;
                    if (reverbWet) reverbWet.value = 30;
                } else if (preset === 'cavern') {
                    if (reverbDecay) reverbDecay.value = 35;
                    if (reverbDamp) reverbDamp.value = 3500;
                    if (reverbWet) reverbWet.value = 45;
                } else if (preset === 'void') {
                    if (reverbDecay) reverbDecay.value = 60;
                    if (reverbDamp) reverbDamp.value = 2000;
                    if (reverbWet) reverbWet.value = 60;
                } else if (preset === 'shimmer') {
                    if (reverbDecay) reverbDecay.value = 40;
                    if (reverbDamp) reverbDamp.value = 12000;
                    if (reverbWet) reverbWet.value = 35;
                }

                if (decayBadge && reverbDecay) decayBadge.innerText = `${(parseFloat(reverbDecay.value) / 10.0).toFixed(1)} s`;
                if (dampBadge && reverbDamp) dampBadge.innerText = `${(parseFloat(reverbDamp.value) / 1000.0).toFixed(1)} kHz`;
                if (wetBadge && reverbWet) wetBadge.innerText = `${reverbWet.value}%`;

                if (this.onConfigChange) this.onConfigChange();
            });
        }

        if (reverbDecay) {
            reverbDecay.addEventListener('input', (e) => {
                if (decayBadge) decayBadge.innerText = `${(parseFloat(e.target.value) / 10.0).toFixed(1)} s`;
                if (this.onConfigChange) this.onConfigChange();
            });
        }

        if (reverbDamp) {
            reverbDamp.addEventListener('input', (e) => {
                if (dampBadge) dampBadge.innerText = `${(parseFloat(e.target.value) / 1000.0).toFixed(1)} kHz`;
                if (this.onConfigChange) this.onConfigChange();
            });
        }

        if (reverbWet) {
            reverbWet.addEventListener('input', (e) => {
                if (wetBadge) wetBadge.innerText = `${e.target.value}%`;
                if (this.onConfigChange) this.onConfigChange();
            });
        }
    }

    async bindIRControls() {
        const modeSelect = document.getElementById('reverbModeSelect');
        const freeverbGroup = document.getElementById('freeverbControlsGroup');
        const irGroup = document.getElementById('irControlsGroup');

        const irPresetSelect = document.getElementById('irPresetSelect');
        const irDropZone = document.getElementById('irDropZone');
        const irFileInput = document.getElementById('irFileInput');
        const irPreDelay = document.getElementById('irPreDelay');
        const irPreDelayBadge = document.getElementById('irPreDelayBadge');

        // Initial load of default IR preset
        await this.irEngine.loadBuiltinPreset('hangar');
        this.updateIRUI();

        if (modeSelect) {
            modeSelect.addEventListener('change', (e) => {
                const mode = e.target.value;
                if (freeverbGroup) freeverbGroup.style.display = mode === 'freeverb' ? 'block' : 'none';
                if (irGroup) irGroup.style.display = mode === 'ir' ? 'flex' : 'none';
                if (this.onConfigChange) this.onConfigChange();
            });
        }

        if (irPresetSelect) {
            irPresetSelect.addEventListener('change', async (e) => {
                const key = e.target.value;
                if (key === 'custom') {
                    if (irFileInput) irFileInput.click();
                } else {
                    await this.irEngine.loadBuiltinPreset(key);
                    this.updateIRUI();
                    if (this.onConfigChange) this.onConfigChange();
                }
            });
        }

        if (irPreDelay && irPreDelayBadge) {
            irPreDelay.addEventListener('input', (e) => {
                irPreDelayBadge.innerText = `${e.target.value} ms`;
                if (this.onConfigChange) this.onConfigChange();
            });
        }

        // Custom File Input & Drag and Drop handlers
        if (irDropZone && irFileInput) {
            irDropZone.addEventListener('click', () => irFileInput.click());

            irDropZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                irDropZone.style.borderColor = 'var(--accent)';
                irDropZone.style.background = 'rgba(0, 229, 255, 0.15)';
            });

            irDropZone.addEventListener('dragleave', () => {
                irDropZone.style.borderColor = 'var(--accent)';
                irDropZone.style.background = 'rgba(0, 229, 255, 0.05)';
            });

            irDropZone.addEventListener('drop', async (e) => {
                e.preventDefault();
                irDropZone.style.background = 'rgba(0, 229, 255, 0.05)';
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    await this.handleFileSelected(e.dataTransfer.files[0]);
                }
            });

            irFileInput.addEventListener('change', async (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    await this.handleFileSelected(e.target.files[0]);
                }
            });
        }
    }

    async handleFileSelected(file) {
        if (!file.name.toLowerCase().endsWith('.wav')) {
            alert('Please select a valid .wav Audio Impulse Response file.');
            return;
        }

        const irDropZoneLabel = document.getElementById('irDropZoneLabel');
        const irPresetSelect = document.getElementById('irPresetSelect');

        if (irDropZoneLabel) irDropZoneLabel.innerText = `⏳ Decoding ${file.name}...`;

        const arrayBuffer = await file.arrayBuffer();
        const success = await this.irEngine.loadCustomWav(arrayBuffer, file.name);

        if (success) {
            if (irPresetSelect) irPresetSelect.value = 'custom';
            if (irDropZoneLabel) irDropZoneLabel.innerText = `✅ Loaded: ${file.name}`;
            this.updateIRUI();
            if (this.onConfigChange) this.onConfigChange();
        } else {
            if (irDropZoneLabel) irDropZoneLabel.innerText = `❌ Error Decoding File`;
        }
    }

    updateIRUI() {
        const irNameBadge = document.getElementById('irNameBadge');
        const irCanvas = document.getElementById('irCanvas');

        if (irNameBadge) irNameBadge.innerText = this.irEngine.irName;
        if (irCanvas) this.irEngine.drawIRWaveform(irCanvas);
    }

    readConfig() {
        const getValue = (id, defaultVal) => {
            const el = document.getElementById(id);
            return el ? el.value : defaultVal;
        };

        const getChecked = (id) => {
            const el = document.getElementById(id);
            return el ? el.checked : false;
        };

        return {
            scale: getValue('scaleSelect', 'gMinorPent'),
            tempo: parseInt(getValue('tempoInput', '120')),
            timeStretch: parseFloat(getValue('timeStretchSelect', '1')),

            mapPitch: getChecked('mapPitch'),
            pitchDepth: parseFloat(getValue('pitchDepth', '50')),
            pitchRegister: parseInt(getValue('pitchRegister', '0')),
            pitchSnap: parseFloat(getValue('pitchSnap', '0')),
            pitchGlide: parseFloat(getValue('pitchGlide', '0')),

            mapVelocity: getChecked('mapVelocity'),
            velTopology: getValue('velTopology', 'expander'),
            velDepth: parseFloat(getValue('velDepth', '100')),
            velFloor: parseFloat(getValue('velFloor', '0')),
            velCurve: parseFloat(getValue('velCurve', '0')),
            velSmooth: parseFloat(getValue('velSmooth', '0')),

            mapFilter: getChecked('mapFilter'),
            filtDepth: parseFloat(getValue('filtDepth', '100')),
            filtCutoff: parseFloat(getValue('filtCutoff', '200')),
            filtRes: parseFloat(getValue('filtRes', '10')),
            filtType: getValue('filtType', 'lowpass'),

            enableOverdrive: getChecked('enableOverdrive'),
            overdriveDrive: parseFloat(getValue('overdriveDrive', '50')),
            overdriveTone: parseFloat(getValue('overdriveTone', '800')),
            overdriveWarmth: parseFloat(getValue('overdriveWarmth', '5')) / 100,
            overdriveMix: parseFloat(getValue('overdriveMix', '50')),

            enableEQ: getChecked('enableEQ'),
            eqTopology: getValue('eqTopology', 'api'),

            enableReverb: getChecked('enableReverb'),
            reverbMode: getValue('reverbModeSelect', 'freeverb'),
            reverbDecay: parseFloat(getValue('reverbDecay', '20')) / 10.0,
            reverbDamp: parseFloat(getValue('reverbDamp', '6000')),
            reverbWet: parseFloat(getValue('reverbWet', '30')) / 100.0,

            irPreDelay: parseFloat(getValue('irPreDelay', '0')),
            irEngineInstance: this.irEngine,

            mapPan: getChecked('mapPan'),
            panDepth: parseFloat(getValue('panDepth', '100')),
            panOffset: parseFloat(getValue('panOffset', '0')),
            panMode: getValue('panMode', 'data'),

            stereoWidth: parseFloat(getValue('stereoWidth', '100')),
            monoBass: parseFloat(getValue('monoBass', '140')),

            mapDensity: getChecked('mapDensity'),
            denseDepth: parseFloat(getValue('denseDepth', '75')),
            denseGrid: parseInt(getValue('denseGrid', '8')),
            denseGate: parseFloat(getValue('denseGate', '50')),
            denseThresh: parseFloat(getValue('denseThresh', '20')),

            sculptSlew: getChecked('sculptSlew'),
            slewAttack: parseFloat(getValue('slewAttack', '100')),
            slewDecay: parseFloat(getValue('slewDecay', '500')),
            sculptInvert: getChecked('sculptInvert')
        };
    }
}