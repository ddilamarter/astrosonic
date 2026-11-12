import { SynthEngine } from './dsp/synth-engine.js';
import { nerdBlurbs } from './data/telemetryLoader.js';
import { updateEQTopology } from './dsp/eq-engine.js';
import { SpectralVisualizer } from './ui/spectral-visualizer.js';
import { ThemeManager } from './ui/theme-manager.js';
import { DrawerControls } from './ui/drawer-controls.js';
import { generateStandaloneMidiUri } from './export/midi-export.js';
import { generateStandaloneWavBlob } from './export/wav-export.js';

document.addEventListener('DOMContentLoaded', () => {
    
    /* === [MODULE: CORE ENGINE & SPECTRAL VISUALIZER INIT] START === */
// Core Engine Init
const synth = new SynthEngine();

// Query Visualizer Canvas Element
const visCanvas = document.getElementById('astroVisualizer');
let visualizer = null;

if (visCanvas) {
    visualizer = new SpectralVisualizer(visCanvas, synth);
    visualizer.start();
}

// Mode Selector Button Listener (Phrase Waveform | FFT Spectrum | Spectrogram)
const visModeSelector = document.getElementById('visModeSelector');
if (visModeSelector && visualizer) {
    visModeSelector.addEventListener('click', (e) => {
        const btn = e.target.closest('.vis-mode-btn');
        if (!btn) return;

        visModeSelector.querySelectorAll('.vis-mode-btn').forEach(b => {
            b.classList.remove('active');
            b.style.background = 'rgba(255,255,255,0.08)';
            b.style.color = 'var(--text-muted)';
        });

        btn.classList.add('active');
        btn.style.background = 'var(--accent)';
        btn.style.color = '#ffffff';

        const selectedMode = btn.dataset.mode;
        visualizer.setMode(selectedMode);
    });
}
/* === [MODULE: CORE ENGINE & SPECTRAL VISUALIZER INIT] END === */

    // Legacy Scope Compatibility Safeguard
    const scope = typeof Oscilloscope !== 'undefined' ? new Oscilloscope('astroVisualizer') : {
        setAccentColor: () => {},
        draw: () => {},
        startLoop: (cb) => cb && cb(),
        stopLoop: () => {},
        resizeCanvas: () => {}
    };

    // UI Managers
    const themeManager = new ThemeManager((color) => scope.setAccentColor(color));
    const drawerControls = new DrawerControls(() => triggerUpdate());
    /* === [MODULE: CORE ENGINE & SPECTRAL VISUALIZER INIT] END === */

    // DOM Elements
    const playBtn = document.getElementById('playBtn');
    const blurbToggleBtn = document.getElementById('blurbToggleBtn');
    const nerdBlurbEl = document.getElementById('currentDatasetBlurb');
    const datasetLabel = document.getElementById('currentDatasetLabel');
    const transportStateBadge = document.getElementById('transportStateBadge');

    const subAudibleDatasets = {
        'smbh-perseus': 'Infrasonic Signal: Enable Pitch mapping for audibility (57 Octaves Below Middle C)',
        'ligo-chirp': 'Frequency Chirp: Enable Pitch mapping for binary merger sweep tracking',
        'ligo-neutron': 'High-Frequency Riser: Enable Pitch mapping for scale quantization'
    };

    function checkSubAudibleGuidance() {
        const warningBadge = document.getElementById('datasetWarningBadge');
        const pitchNotice = document.getElementById('pitchNoticeBadge');
        const mapPitchEl = document.getElementById('mapPitch');
        const reason = subAudibleDatasets[synth.currentDataType];

        if (reason && mapPitchEl && !mapPitchEl.checked) {
            if (warningBadge) {
                warningBadge.innerText = `⚠️ Pitch Mapping Required`;
                warningBadge.title = reason;
                warningBadge.style.display = 'inline-block';
            }
            if (pitchNotice) {
                pitchNotice.innerText = `⚠️ ${reason}`;
                pitchNotice.style.display = 'block';
            }
        } else {
            if (warningBadge) warningBadge.style.display = 'none';
            if (pitchNotice) pitchNotice.style.display = 'none';
        }
    }

    let updateScheduled = false;

    function triggerUpdate() {
        if (!updateScheduled) {
            updateScheduled = true;
            requestAnimationFrame(async () => {
                const config = drawerControls.readConfig();
                
                // Handle Tempo / Time Stretch Updates
                synth.currentBpm = config.tempo;
                synth.totalBars = config.timeStretch;
                const singleBarSec = (60 / synth.currentBpm) * 4;
                synth.barDuration = singleBarSec * synth.totalBars;
                synth.audioDataSize = Math.round(44100 * synth.barDuration);
                
                // Update EQ Topology Live
                updateEQTopology(synth.audioCtx, synth.eqNodes, config.eqTopology, document.querySelectorAll('.eq-fader'));

                // Re-calculate Data Array
                await synth.generateCosmicData(synth.currentDataType, config);
                checkSubAudibleGuidance();

                // Live Buffer Update
                if (synth.isPlaying) {
                    synth.start();
                }
                updateScheduled = false;
            });
        }
    }

    // Dataset Selection Click Listeners
    document.querySelectorAll('.dataset-item').forEach(item => {
        item.addEventListener('click', function() {
            document.querySelectorAll('.dataset-item').forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            
            const newType = this.getAttribute('data-type');
            if (datasetLabel) datasetLabel.innerText = this.querySelector('.dataset-title').innerText;
            if (nerdBlurbs[newType] && nerdBlurbEl) nerdBlurbEl.innerText = (typeof nerdBlurbs[newType] === 'object' ? nerdBlurbs[newType].blurb : nerdBlurbs[newType]);
            
            synth.currentDataType = newType;
            triggerUpdate();
        });
    });

    /* === [MODULE: MAIN - PLAY/STOP TOGGLE LISTENERS] START === */
    const transportIconPath = document.getElementById('transportIconPath');
    const playBtnText = document.getElementById('playBtnText');

    playBtn.addEventListener('click', () => {
        if (!synth.isPlaying) {
            synth.start();
            playBtn.classList.add('is-playing');
            if (transportIconPath) transportIconPath.setAttribute('d', 'M6 6h12v12H6z'); // ISO Square
            if (playBtnText) playBtnText.innerText = 'Stop';
            
            if (transportStateBadge) {
                transportStateBadge.innerText = "▶ RUNNING";
                transportStateBadge.style.color = "var(--accent)";
            }
        } else {
            synth.stop();
            playBtn.classList.remove('is-playing');
            if (transportIconPath) transportIconPath.setAttribute('d', 'M8 5v14l11-7z'); // ISO Triangle
            if (playBtnText) playBtnText.innerText = 'Play';

            if (transportStateBadge) {
                transportStateBadge.innerText = "⏸ STOPPED";
                transportStateBadge.style.color = "var(--text-muted)";
            }
        }
    });
    /* === [MODULE: MAIN - PLAY/STOP TOGGLE LISTENERS] END === */

    /* === [MODULE: MAIN - MASTER VOLUME LISTENER] START === */
    const masterVolSlider = document.getElementById('masterVolSlider');
    const masterVolBadge = document.getElementById('masterVolBadge');
    if (masterVolSlider) {
        masterVolSlider.addEventListener('input', (e) => {
            const val = parseInt(e.target.value);
            if (masterVolBadge) masterVolBadge.innerText = `${val}%`;
            synth.setMasterVolume(val);
        });
    }
    /* === [MODULE: MAIN - MASTER VOLUME LISTENER] END === */

    // Control Sliders and Dropdowns
    document.querySelectorAll('input[type="range"], select, input[type="checkbox"]').forEach(el => {
        el.addEventListener('input', triggerUpdate);
        el.addEventListener('change', triggerUpdate);
    });

    // Info Blurb Toggle
    if (blurbToggleBtn) {
        blurbToggleBtn.addEventListener('click', () => {
            if (nerdBlurbEl) nerdBlurbEl.classList.toggle('show');
            blurbToggleBtn.innerText = nerdBlurbEl && nerdBlurbEl.classList.contains('show') ? '✕ Close' : 'ℹ️ Info';
        });
    }

    // Exporters
    const exportMidiBtn = document.getElementById('exportMidiBtn');
    if (exportMidiBtn) {
        exportMidiBtn.addEventListener('click', () => {
            const config = drawerControls.readConfig();
            const uri = generateStandaloneMidiUri(synth.audioData, synth.audioDataSize, config, synth.totalBars, synth.currentBpm);
            const dlLink = document.createElement('a');
            dlLink.href = uri;
            dlLink.download = `AstroSonic_${synth.currentDataType}_${synth.currentBpm}BPM_${config.scale}.mid`;
            document.body.appendChild(dlLink);
            dlLink.click();
            document.body.removeChild(dlLink);
        });
    }

    const exportWavBtn = document.getElementById('exportWavBtn');
    if (exportWavBtn) {
        exportWavBtn.addEventListener('click', () => {
            if (!synth.audioDataL || synth.audioDataSize === 0) return;
            const config = drawerControls.readConfig();
            const wavBlob = generateStandaloneWavBlob(synth.audioDataL, synth.audioDataR, synth.audioDataSize);
            const url = URL.createObjectURL(wavBlob);
            const dlLink = document.createElement('a');
            dlLink.href = url;
            dlLink.download = `AstroSonic_${synth.currentDataType}_${synth.currentBpm}BPM_${config.scale}.wav`;
            document.body.appendChild(dlLink);
            dlLink.click();
            document.body.removeChild(dlLink);
            URL.revokeObjectURL(url);
        });
    }

    // Boot Initial State
    triggerUpdate();
});