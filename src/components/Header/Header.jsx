import React, { useState, useRef, useEffect } from 'react';
import { useAppStore, selectPhraseSecondsLabel } from '../../store/useAppStore.js';
import { saveCurrentSession, loadSessionFromFile } from '../../export/session-file.js';
import { SHAPER_PLATE_BASE, SHAPER_PLATE_OFF, SHAPER_SIZE_SM } from '../Common/shaperPlate.js';
import { FACTORY_GLOBAL_PRESETS } from '../../constants/factoryPresets.js';

export function Header({ triggerBufferUpdate } = {}) {
  const [showSettings, setShowSettings] = useState(false);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const devMode = useAppStore((s) => s.devMode);
  const setDevMode = useAppStore((s) => s.setDevMode);
  const openModal = useAppStore((s) => s.openModal);

  const isPlaying = useAppStore((s) => s.isPlaying);
  const togglePlayback = useAppStore((s) => s.togglePlay);
  const bpm = useAppStore((s) => s.bpm);
  const setBpm = useAppStore((s) => s.setBpm);
  const scale = useAppStore((s) => s.scale);
  const setScale = useAppStore((s) => s.setScale);
  const totalBars = useAppStore((s) => s.totalBars);
  const setTotalBars = useAppStore((s) => s.setTotalBars);
  const masterVolume = useAppStore((s) => s.masterVolume);
  const setMasterVolume = useAppStore((s) => s.setMasterVolume);
  const phraseDurationSec = useAppStore(selectPhraseSecondsLabel);
  const globalPresetKey = useAppStore((s) => s.globalPresetKey);
  const userGlobalPresets = useAppStore((s) => s.userGlobalPresets);
  const applyGlobalPreset = useAppStore((s) => s.applyGlobalPreset);
  const saveGlobalUserPreset = useAppStore((s) => s.saveGlobalUserPreset);

  // Local draft so typing/backspacing is never clamped mid-keystroke
  const [draftBpm, setDraftBpm] = useState(String(bpm));
  useEffect(() => {
    setDraftBpm(String(bpm));
  }, [bpm]);
  const commitBpm = () => {
    const next = Math.max(40, Math.min(240, Number(draftBpm) || 120));
    setBpm(next);
    setDraftBpm(String(next));
  };

  // Tap Tempo calculation
  const tapTimesRef = useRef([]);
  const handleTapTempo = () => {
    const now = performance.now();
    const taps = tapTimesRef.current;
    if (taps.length > 0 && now - taps[taps.length - 1] > 2000) {
      tapTimesRef.current = [];
    }
    tapTimesRef.current.push(now);
    if (tapTimesRef.current.length > 4) {
      tapTimesRef.current.shift();
    }
    if (tapTimesRef.current.length >= 2) {
      const t = tapTimesRef.current;
      const intervals = [];
      for (let i = 1; i < t.length; i++) {
        intervals.push(t[i] - t[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      setBpm(Math.round(60000 / avgInterval));
    }
  };

  // Session file (.astrosonic) open / save
  const sessionInputRef = useRef(null);
  const handleSaveSession = () => {
    saveCurrentSession(useAppStore.getState()).catch((err) => alert(`Session save failed: ${err.message}`));
  };
  const handleSessionPicked = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    loadSessionFromFile(file, useAppStore, triggerBufferUpdate).catch((err) => alert(`Session load failed: ${err.message}`));
  };

  const themes = [
    { id: 'default', label: '🔵 Deep Space (Cyan)' },
    { id: 'martian', label: '🔴 Martian Rust (Orange)' },
    { id: 'nebula', label: '🟣 Nebula Void (Magenta)' },
    { id: 'orbital', label: '⚪ Orbital Lab (Cerulean)' },
    { id: 'monolith', label: '⚫ Monolith (Minimal)' }
  ];

  return (
    <div className="app-header h-14 max-lg:h-auto max-lg:min-h-[44px] max-lg:py-1 px-3 bg-[#0d1117] border-b border-white/10 gap-1.5 flex-nowrap w-full max-w-full" data-slot="c0-conductor-bar">
      {/* C0.1 Brand Hub */}
      <div className="flex items-center gap-2 shrink-0 whitespace-nowrap -ml-1.5 mr-4" data-slot="c0-logo">
        <div className="logo text-base font-bold tracking-widest text-white">
          <div className="grid grid-cols-[auto_auto] items-baseline gap-x-1.5 leading-tight whitespace-nowrap text-left">
            <span aria-hidden="true">🪐</span>
            <span>ASTROSONIC</span>
            <span aria-hidden="true" />
            <span className="text-[10px] font-mono text-cyan-400/80 tracking-tight text-left">v1.0</span>
          </div>
        </div>
      </div>

      {/* C0.2 Transport Cluster */}
      <div className="flex items-center gap-1.5 shrink-0" id="conductorTransport">
        <button
          className={`play-btn text-sm font-bold tracking-tight px-2 py-1.5 ${isPlaying ? 'is-playing' : ''}`}
          id="playBtn"
          onClick={() => {
            // Unlock the AudioContext synchronously inside the user gesture (autoplay policy); the transport
            // effect in useSynthEngine then awaits resume() before starting playback.
            const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
            if (synth && typeof synth.initAudioContext === 'function') {
              try { synth.initAudioContext(); } catch (err) { console.warn('[SynthEngine] initAudioContext failed:', err); }
            }
            togglePlayback();
          }}
          aria-label="Toggle Transport"
        >
          <svg className="transport-icon" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
            {isPlaying ? <path d="M6 6h12v12H6z" /> : <path d="M8 5v14l11-7z" />}
          </svg>
          <span id="playBtnText">{isPlaying ? 'Stop' : 'Play'}</span>
        </button>
        <span id="transportStateBadge" className="sr-only">
          {isPlaying ? 'RUNNING' : 'STOPPED'}
        </span>
      </div>

      {/* C0.3 Conductor Tempo */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="text-xs font-semibold tracking-wider text-[var(--text-dim)] uppercase">BPM</span>
        <input
          type="number"
          id="tempoInput"
          min="40"
          max="240"
          value={draftBpm}
          onChange={(e) => setDraftBpm(e.target.value)}
          onBlur={commitBpm}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitBpm();
              e.currentTarget.blur();
            }
          }}
          className="tempo-input w-12 text-center font-mono text-sm font-bold bg-black/40 border border-white/10 rounded px-1 text-white"
          title="Tempo (BPM): Min 40 / Max 240"
        />
        <button
          id="tapTempoBtn"
          onClick={handleTapTempo}
          className={`${SHAPER_PLATE_BASE} ${SHAPER_SIZE_SM} ${SHAPER_PLATE_OFF}`}
        >
          TAP
        </button>
      </div>

      {/* C0.4 Harmonic Law */}
      <div className="flex items-center gap-1.5 min-w-0 shrink">
        <span className="text-xs font-semibold tracking-wider text-[var(--text-dim)] uppercase select-none">KEY</span>
        <select
          id="scaleSelect"
          className="mode-dropdown-select text-xs font-semibold py-1 px-2 min-w-0 max-w-[165px] truncate"
          value={scale}
          onChange={(e) => setScale(e.target.value)}
          title="Key / Scale"
        >
          <optgroup label="Minor Pentatonic (Foolproof)">
            <option value="cMinorPent">C Minor Pentatonic</option>
            <option value="dbMinorPent">C# / Db Minor Pentatonic</option>
            <option value="dMinorPent">D Minor Pentatonic</option>
            <option value="ebMinorPent">Eb Minor Pentatonic</option>
            <option value="eMinorPent">E Minor Pentatonic</option>
            <option value="fMinorPent">F Minor Pentatonic</option>
            <option value="fsMinorPent">F# / Gb Minor Pentatonic</option>
            <option value="gMinorPent">G Minor Pentatonic</option>
            <option value="abMinorPent">Ab Minor Pentatonic</option>
            <option value="aMinorPent">A Minor Pentatonic</option>
            <option value="bbMinorPent">Bb Minor Pentatonic</option>
            <option value="bMinorPent">B Minor Pentatonic</option>
          </optgroup>
          <optgroup label="Natural Minor (Cinematic)">
            <option value="cNaturalMinor">C Natural Minor</option>
            <option value="dbNaturalMinor">C# / Db Natural Minor</option>
            <option value="dNaturalMinor">D Natural Minor</option>
            <option value="ebNaturalMinor">Eb Natural Minor</option>
            <option value="eMinor">E Natural Minor</option>
            <option value="fNaturalMinor">F Natural Minor</option>
            <option value="fsNaturalMinor">F# / Gb Natural Minor</option>
            <option value="gNaturalMinor">G Natural Minor</option>
            <option value="abNaturalMinor">Ab Natural Minor</option>
            <option value="aMinor">A Natural Minor (Aeolian)</option>
            <option value="bbNaturalMinor">Bb Natural Minor</option>
            <option value="bNaturalMinor">B Natural Minor</option>
          </optgroup>
          <optgroup label="Major (Bright)">
            <option value="cMajor">C Major</option>
            <option value="cMajorPent">C Major Pentatonic</option>
            <option value="dbMajor">C# / Db Major</option>
            <option value="dMajor">D Major</option>
            <option value="ebMajor">Eb Major</option>
            <option value="eMajor">E Major</option>
            <option value="fMajor">F Major</option>
            <option value="fsMajor">F# / Gb Major</option>
            <option value="gMajor">G Major</option>
            <option value="abMajor">Ab Major</option>
            <option value="aMajor">A Major</option>
            <option value="bbMajor">Bb Major</option>
            <option value="bMajor">B Major</option>
          </optgroup>
          <optgroup label="Modes &amp; Exotic">
            <option value="dDorian">D Dorian Mode</option>
            <option value="fLydian">F Lydian Mode</option>
            <option value="cosmicPhrygian">D Phrygian Dominant</option>
            <option value="wholeTone">Whole Tone (Cosmic Drift)</option>
            <option value="cDorian">C Dorian</option>
            <option value="eDorian">E Dorian</option>
            <option value="fsDorian">F# / Gb Dorian</option>
            <option value="ePhrygian">E Phrygian</option>
            <option value="fsPhrygian">F# / Gb Phrygian</option>
            <option value="cLydian">C Lydian</option>
            <option value="eLydian">E Lydian</option>
            <option value="gLydian">G Lydian</option>
            <option value="gMixolydian">G Mixolydian</option>
            <option value="aMixolydian">A Mixolydian</option>
            <option value="dMixolydian">D Mixolydian</option>
            <option value="bLocrian">B Locrian</option>
            <option value="cHarmonicMinor">C Harmonic Minor</option>
            <option value="aHarmonicMinor">A Harmonic Minor</option>
            <option value="bHarmonicMinor">B Harmonic Minor</option>
            <option value="cMelodicMinor">C Melodic Minor</option>
            <option value="aMelodicMinor">A Melodic Minor</option>
            <option value="cPhrygianDominant">C Phrygian Dominant</option>
            <option value="ePhrygianDominant">E Phrygian Dominant</option>
            <option value="cHirajoshi">C Hirajoshi</option>
            <option value="aHirajoshi">A Hirajoshi</option>
            <option value="cWholeTone">C Whole Tone</option>
          </optgroup>
        </select>
      </div>

      {/* C0.5 Metric Loop Selector */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="text-xs font-semibold tracking-wider text-[var(--text-dim)] uppercase select-none">BARS</span>
        <select
          id="loopLengthSelect"
          className="mode-dropdown-select text-xs font-mono font-semibold py-1 px-2"
          value={totalBars}
          onChange={(e) => setTotalBars(e.target.value)}
          title="Phrase Length"
        >
          <option value="0.5">1/2 Bar</option>
          <option value="1">1 Bar</option>
          <option value="2">2 Bars</option>
          <option value="4">4 Bars</option>
          <option value="8">8 Bars</option>
          <option value="16">16 Bars</option>
        </select>
        <span
          id="loopLengthBadge"
          className="font-mono text-xs px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-[var(--accent)]"
        >
          {phraseDurationSec}s
        </span>
      </div>

      {/* C0.6 Master Output */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="text-xs font-semibold text-[var(--text-dim)]" title="Master Volume">🔊</span>
        <input
          type="range"
          id="masterVolSlider"
          min="0"
          max="100"
          value={masterVolume}
          onChange={(e) => setMasterVolume(e.target.value)}
          onDoubleClick={() => setMasterVolume(80)}
          className="w-16" style={{ width: '64px', margin: 0, cursor: 'pointer' }}
          title="Master Volume"
        />
        <span
          id="masterVolBadge"
          className="font-mono text-xs text-[var(--accent)] min-w-[36px] text-right"
        >
          {masterVolume}%
        </span>
      </div>

      {/* C0.6b Global Preset Selector */}
      <div className="flex items-center gap-1.5 px-2 border-l border-r border-[var(--border)] h-8 min-w-0 max-w-[280px] shrink flex-nowrap overflow-hidden">
        <span className="text-[10px] font-mono uppercase text-zinc-400 whitespace-nowrap">PRESET:</span>
        <select
          data-slot="c0-preset-select"
          aria-label="Global Preset"
          value={globalPresetKey || ''}
          onChange={(e) => {
            const pKey = e.target.value;
            if (!pKey) return;
            const engine = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
            if (engine && typeof engine.transitionPreset === 'function') {
              engine.transitionPreset(() => applyGlobalPreset(pKey));
            } else {
              applyGlobalPreset(pKey);
            }
          }}
          title={(FACTORY_GLOBAL_PRESETS[globalPresetKey] || userGlobalPresets?.[globalPresetKey])?.name || ''}
          className="mode-dropdown-select text-xs font-semibold py-1 px-2 min-w-0 w-[200px] max-w-[200px] shrink truncate"
        >
          {Object.entries(FACTORY_GLOBAL_PRESETS).map(([k, p]) => (
            <option
              key={k}
              value={k}
              className="bg-[#0f1520] text-slate-200 checked:bg-cyan-950 checked:text-cyan-300 checked:font-bold"
            >
              {globalPresetKey === k ? '▶ ' : ''}{p.name}
            </option>
          ))}
          {Object.keys(userGlobalPresets || {}).length > 0 && (
            <optgroup label="User Presets" className="bg-[#0f1520] text-slate-400">
              {Object.entries(userGlobalPresets).map(([k, p]) => (
                <option
                  key={k}
                  value={k}
                  className="bg-[#0f1520] text-slate-200 checked:bg-cyan-950 checked:text-cyan-300 checked:font-bold"
                >
                  {globalPresetKey === k ? '▶ ' : ''}{p.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      {/* C0.7 Right Cluster */}
      <div className="ml-auto flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-slot="c0-preset-save"
          onClick={() => {
            const name = window.prompt('Save Global Console Preset As:');
            if (name && name.trim()) saveGlobalUserPreset(name.trim());
          }}
          className={`${SHAPER_PLATE_BASE} ${SHAPER_SIZE_SM} ${SHAPER_PLATE_OFF}`}
          title="Save current console state as preset. Stored locally in this browser. For permanent, portable backup across devices, use SAVE in the top bar to export an .astrosonic session file."
        >
          Save Preset
        </button>

        {/* C0.7 Session */}
        <div className="shrink-0 flex items-center gap-1.5">
        <button
          id="openSessionBtn"
          type="button"
          onClick={() => sessionInputRef.current && sessionInputRef.current.click()}
          className={`${SHAPER_PLATE_BASE} ${SHAPER_SIZE_SM} ${SHAPER_PLATE_OFF}`}
          title="Open .astrosonic session (or drop a file anywhere)"
        >
          Open
        </button>
        <button
          id="saveSessionBtn"
          type="button"
          onClick={handleSaveSession}
          className={`${SHAPER_PLATE_BASE} ${SHAPER_SIZE_SM} ${SHAPER_PLATE_OFF}`}
          title="Save .astrosonic session"
        >
          Save
        </button>
        <input
          ref={sessionInputRef}
          type="file"
          accept=".astrosonic,.json"
          style={{ display: 'none' }}
          onChange={handleSessionPicked}
        />
      </div>

      {/* C0.7 Utilities */}
      <div className="user-menu relative shrink-0 whitespace-nowrap flex items-center gap-1.5">
        <button
          type="button"
          data-slot="c0-help-btn"
          className="btn-hw btn-hw-sm"
          onClick={() => openModal('HELP')}
        >
          Help
        </button>
        <div
          className="settings-link text-xs font-semibold cursor-pointer select-none"
          data-slot="c0-settings-btn"
          onClick={() => setShowSettings(!showSettings)}
        >
          ⚙️ Settings
        </div>

        {showSettings && (
          <div className="settings-modal" style={{ display: 'block' }}>
            <h3>Interface Theme</h3>
            {themes.map((t) => (
              <button
                key={t.id}
                className={`theme-btn ${theme === t.id ? 'active' : ''}`}
                onClick={() => {
                  setTheme(t.id);
                  setShowSettings(false);
                }}
              >
                {t.label}
              </button>
            ))}
            <h3>Developer</h3>
            <label
              data-slot="settings-dev-mode-toggle"
              style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer', userSelect: 'none' }}
            >
              <input
                type="checkbox"
                checked={devMode}
                onChange={(e) => setDevMode(e.target.checked)}
              />
              Developer Mode (Show Preset JSON Harvester)
            </label>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

