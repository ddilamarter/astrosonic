// DEV-only read-only probe for EOSS / Playwright parity checks (TD-001).
// Attached only when import.meta.env.DEV is true; production builds never expose window.__EOSS_PROBE__.

const HEAD_LEN = 16;

export function summarizeBuffer(samples, sampleRate) {
  const arr = samples ? Float32Array.from(samples) : new Float32Array(0);
  let sumSq = 0;
  for (let i = 0; i < arr.length; i++) sumSq += arr[i] * arr[i];
  const rms = arr.length ? Math.sqrt(sumSq / arr.length) : 0;
  return {
    length: arr.length,
    sampleRate: sampleRate ?? null,
    rms,
    head: Array.from(arr.slice(0, HEAD_LEN))
  };
}

// DOM / layout / LED inspector: scans visible [data-slot] windows, C2 jewel LEDs, and c2-module-mix readouts.
// Flags scroll overflow, off-viewport clipping, and LED-vs-store enabled mismatches.
export function inspectLayout({ getStoreEnabled } = {}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isShown = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
  };
  const visible = Array.from(document.querySelectorAll('[data-slot]')).filter(isShown);
  const labs = Array.from(document.querySelectorAll('[data-lab-type]')).filter(isShown);
  const overflow = [];
  const offViewport = [];
  // Overflow is judged only inside open floating lab BODIES (the window frame itself is excluded: its 1px border
  // and rounded overflow-hidden clip are cosmetic), and only on clipping containers (overflow hidden/clip).
  // Intentional scroll regions (overflow auto/scroll: preset browser, telemetry table) are excluded by design.
  for (const lab of labs) {
    const labId = lab.getAttribute('data-lab-type');
    for (const el of lab.querySelectorAll('*')) {
      if (!isShown(el)) continue;
      const cs = getComputedStyle(el);
      const clipY = (cs.overflowY === 'hidden' || cs.overflowY === 'clip') && el.scrollHeight > el.clientHeight + 1;
      const clipX = (cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 1;
      if (clipY || clipX) {
        overflow.push({ slot: el.getAttribute('data-slot') || labId, scrollH: el.scrollHeight, clientH: el.clientHeight, scrollW: el.scrollWidth, clientW: el.clientWidth });
      }
    }
  }
  for (const el of visible) {
    const slot = el.getAttribute('data-slot');
    const r = el.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) offViewport.push(slot);
  }
  const ledMismatch = [];
  document.querySelectorAll('[data-slot="c2-module-strip"][data-module-id]').forEach((strip) => {
    const id = strip.getAttribute('data-module-id');
    const jewel = strip.querySelector('[data-slot="c2-module-power"]');
    if (!jewel || typeof getStoreEnabled !== 'function') return;
    const store = getStoreEnabled(id);
    if (store === null || store === undefined) return;
    const led = jewel.getAttribute('aria-checked') === 'true';
    if (led !== Boolean(store)) ledMismatch.push({ module: id, led, store: Boolean(store) });
  });
  const mixReadouts = document.querySelectorAll('[data-slot="c2-module-mix"]').length;
  return { scanned: visible.length, mixReadouts, overflow, offViewport, ledMismatch, ok: !overflow.length && !offViewport.length && !ledMismatch.length };
}

// Direction-reversal rate (Hz): reversals / 2 / seconds (each reversal is a half cycle). Sub-deadband moves are noise.
export function reversalRateHz(series, durationSec, deadband = 0.005) {
  if (!series || series.length < 3 || !(durationSec > 0)) return 0;
  let reversals = 0;
  let dir = 0;
  let last = series[0];
  for (let i = 1; i < series.length; i++) {
    const d = series[i] - last;
    if (Math.abs(d) < deadband) continue;
    const s = d > 0 ? 1 : -1;
    if (dir !== 0 && s !== dir) reversals++;
    dir = s;
    last = series[i];
  }
  return reversals / 2 / durationSec;
}

// Pure reducer: windows = [{ l, r, zcHz }] per ~30ms slice (L/R RMS + zero-crossing rate).
// 3-window centered moving average (edges use available neighbours). Removes single-window jitter before reversal counting.
function movingAverage3(arr) {
  return arr.map((_, i) => {
    const lo = Math.max(0, i - 1);
    const hi = Math.min(arr.length - 1, i + 1);
    let s = 0;
    for (let j = lo; j <= hi; j++) s += arr[j];
    return s / (hi - lo + 1);
  });
}

// Modules whose modulation is spectral (zcr) rather than stereo/amplitude: relZcrDepth may win over stereoSwing here.
const SPECTRAL_MODULE_IDS = new Set(['pitch', 'filter', 'overdrive']);

export function summarizeStereoWindows(windows, durationMs, moduleKey = null) {
  const n = windows?.length || 0;
  if (!n) {
    return { leftRms: 0, rightRms: 0, totalRms: 0, panTrajectory: [], envTrajectory: [], zcrTrajectory: [], stereoSwing: 0, audioModRateHz: 0, envDepth: 0, relZcrDepth: 0, zcrHz: 0, windowCount: 0, dominantEnvelope: 'none' };
  }
  let sumL = 0;
  let sumR = 0;
  let zcSum = 0;
  const panTrajectory = [];
  const windowRms = [];
  const zcrRaw = [];
  for (const w of windows) {
    sumL += w.l * w.l;
    sumR += w.r * w.r;
    zcSum += w.zcHz;
    panTrajectory.push((w.r - w.l) / (w.r + w.l + 1e-9));
    windowRms.push((w.l + w.r) / 2);
    zcrRaw.push(Number(w.zcHz) || 0);
  }
  const stereoSwing = Math.max(...panTrajectory) - Math.min(...panTrajectory);
  const envMax = Math.max(...windowRms);
  const envMin = Math.min(...windowRms);
  const envDepth = (envMax - envMin) / (envMax + 1e-9);
  const zcrMax = Math.max(...zcrRaw);
  const zcrMin = Math.min(...zcrRaw);
  // Physical relative spectral swing: 0 = flat ZCR, approaches 1 when the ZCR range dominates its level.
  const relZcrDepth = (zcrMax - zcrMin) / (zcrMax + zcrMin + 1e-9);
  const durationSec = durationMs / 1000;
  const envTrajectory = windowRms.map((v) => v / (envMax + 1e-9));
  // Zero-crossing rate (Hz) per window, normalized 0..1 across the capture (spectral brightness / pitch trace).
  const zcrTrajectory = zcrRaw.map((z) => (z - zcrMin) / (zcrMax - zcrMin + 1e-9));
  const panSmooth = movingAverage3(panTrajectory);
  const envSmooth = movingAverage3(envTrajectory);
  const zcrSmooth = movingAverage3(zcrTrajectory);
  // Dominant modulation: stereo swing (pan), spectral depth (zcr), or amplitude depth (env), whichever is largest.
  const candidates = [
    { kind: 'stereo', depth: stereoSwing, series: panSmooth },
    { kind: 'spectral', depth: relZcrDepth, series: zcrSmooth },
    { kind: 'amplitude', depth: envDepth, series: envSmooth },
  ];
  const spectralWins = moduleKey !== null && SPECTRAL_MODULE_IDS.has(moduleKey) && stereoSwing < 0.35 && relZcrDepth > 0.12;
  const dominant = spectralWins
    ? candidates[1]
    : candidates.reduce((best, c) => (c.depth > best.depth ? c : best), candidates[0]);
  const audioModRateHz = reversalRateHz(dominant.series, durationSec, 0.02);
  return {
    leftRms: Math.sqrt(sumL / n),
    rightRms: Math.sqrt(sumR / n),
    totalRms: Math.sqrt((sumL + sumR) / (2 * n)),
    panTrajectory,
    envTrajectory,
    zcrTrajectory,
    stereoSwing,
    audioModRateHz,
    envDepth,
    relZcrDepth,
    zcrHz: zcSum / n,
    windowCount: n,
    dominantEnvelope: dominant.kind
  };
}

// DOM ghost-needle watcher for one open MOD_* floating window. Samples per rAF frame over durationMs.
// Norms are 0..1 positions along the corridor track element (data-slot ending in "-track").
export function watchGhostNeedles(moduleKey, durationMs = 700) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return Promise.resolve(null);
  const key = String(moduleKey).startsWith('MOD_') ? String(moduleKey) : `MOD_${String(moduleKey).toUpperCase()}`;
  const lab = document.querySelector(`[data-lab-type="${key}"]`);
  if (!lab) {
    return Promise.resolve({ labFound: false, visibleCount: 0, minNorm: null, maxNorm: null, spanNorm: 0, visualModRateHz: 0, exceedsCorridor: false, riseSteps: 0, fallSteps: 0, peakRatio: null, samples: 0 });
  }
  // Ghost needles must be genuinely visible: non-trivial box (>=1px wide, >=8px tall) and opacity above 0.1,
  // so a collapsed or faded needle can never false-pass the @audit visual checks.
  const isShown = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width >= 1 && r.height >= 8 && parseFloat(cs.opacity) > 0.1
      && cs.display !== 'none' && cs.visibility !== 'hidden';
  };
  const sliders = Array.from(lab.querySelectorAll('input[type="range"][data-slot="c2-drawer-fader"]'));
  const lowInput = sliders.find((el) => /LEFT|MIN/i.test(el.getAttribute('aria-label') || '')) || null;
  const highInput = sliders.find((el) => /RIGHT|MAX/i.test(el.getAttribute('aria-label') || '')) || null;
  // Corridor track = the slider track wrapping the LOW/HIGH corridor inputs (not the first -track in the window).
  const corridorInput = lowInput || highInput || lab.querySelector('input[type="range"][data-param-key]');
  const trackEl = corridorInput?.closest('[data-slot$="-track"]') || corridorInput?.parentElement || lab.querySelector('[data-slot$="-track"]');
  const corridorLow = lowInput ? Number(lowInput.value) / 1000 : null;
  const corridorHigh = highInput ? Number(highInput.value) / 1000 : null;
  // Each ghost's own ruler: the track of the fader it is pinned to, resolved by the needle's data-anchor-key.
  // Falls back to null, so the caller uses the shared corridor track.
  const needleTrack = (g) => {
    const key = g.getAttribute('data-anchor-key');
    if (!key) return null;
    const input = lab.querySelector(`[data-param-key="${key}"] input[type="range"], input[type="range"][data-param-key="${key}"]`);
    return input ? input.closest('[data-slot$="-track"]') || input.parentElement : null;
  };
  // Per-needle series: index i = i-th visible ghost in DOM order (stable across frames for one module).
  const perNeedle = [];
  let visibleMax = 0;
  let globalMin = null;
  let globalMax = null;
  return new Promise((resolve) => {
    const t0 = performance.now();
    let raf = 0;
    const finish = () => {
      cancelAnimationFrame(raf);
      // Primary needle = largest individual excursion (max_i - min_i); static secondary needles cannot mask it.
      const excursion = (s) => (s.norms.length ? Math.max(...s.norms) - Math.min(...s.norms) : 0);
      const primary = perNeedle.reduce((best, s) => (best === null || excursion(s) > excursion(best) ? s : best), null);
      const series = primary ? primary.norms : [];
      const minNorm = primary && series.length ? Math.min(...series) : null;
      const maxNorm = primary && series.length ? Math.max(...series) : null;
      const spanNorm = minNorm === null ? 0 : maxNorm - minNorm;
      // Corridor check covers every visible needle (any needle escaping the corridor is a failure).
      const exceedsCorridor = corridorLow !== null && corridorHigh !== null && globalMin !== null
        ? globalMin < corridorLow - 0.02 || globalMax > corridorHigh + 0.02
        : false;
      // Contour shape from the primary needle's own trajectory (sub-deadband moves ignored).
      let riseSteps = 0;
      let fallSteps = 0;
      for (let i = 1; i < series.length; i++) {
        const d = series[i] - series[i - 1];
        if (d >= 0.005) riseSteps++;
        else if (d <= -0.005) fallSteps++;
      }
      // Peak target: where the highest ghost sits inside the corridor (0 = low edge, 1 = high edge).
      const corridorSpan = corridorLow !== null && corridorHigh !== null ? corridorHigh - corridorLow : 0;
      const peakRatio = globalMax !== null && corridorSpan > 0 ? (globalMax - corridorLow) / corridorSpan : null;
      resolve({
        labFound: true,
        visibleCount: visibleMax,
        minNorm,
        maxNorm,
        spanNorm,
        visualModRateHz: reversalRateHz(series, durationMs / 1000, 0.005),
        exceedsCorridor,
        corridorLow,
        corridorHigh,
        riseSteps,
        fallSteps,
        peakRatio,
        samples: series.length,
        primaryIndex: primary ? perNeedle.indexOf(primary) : -1,
        needleCount: perNeedle.length
      });
    };
    const tick = () => {
      const ghosts = Array.from(lab.querySelectorAll('[data-slot="c2-shaper-ghost-needle"]')).filter(isShown);
      visibleMax = Math.max(visibleMax, ghosts.length);
      if (ghosts.length) {
        ghosts.forEach((g, i) => {
          // Each needle is normalized against its own pinned track (the fader it rides), falling back to the shared corridor.
          const own = needleTrack(g) || trackEl;
          const tr = own ? own.getBoundingClientRect() : null;
          if (tr && tr.width > 0) {
            const r = g.getBoundingClientRect();
            const n = (r.left + r.width / 2 - tr.left) / tr.width;
            if (!perNeedle[i]) perNeedle[i] = { norms: [] };
            perNeedle[i].norms.push(n);
            globalMin = globalMin === null ? n : Math.min(globalMin, n);
            globalMax = globalMax === null ? n : Math.max(globalMax, n);
          }
        });
      }
      if (performance.now() - t0 >= durationMs) finish();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });
}

// Stereo L/R capture: the engine supplies per-window samples; this reduces them to the probe contract.
export async function captureStereoAudioProbe(capture, durationMs = 700, moduleKey = null) {
  const res = capture ? await capture(durationMs) : null;
  if (!res || !Array.isArray(res.windows)) return null;
  return summarizeStereoWindows(res.windows, durationMs, moduleKey);
}

// Live DSP trajectory: samples are the applied modulator targets from the 20ms engine loop (no melody/envelope content).
// Normalised to 0..1 across the capture so the deadband is unit-free for Hz, cents, gain and pan targets alike.
export function summarizeDspTrajectory(samples, durationMs) {
  const xs = Array.isArray(samples) ? samples.filter((v) => Number.isFinite(v)) : [];
  if (xs.length < 3) return { sampleCount: xs.length, audioModRateHz: 0, dspSpan: 0 };
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const span = hi - lo;
  const norm = span > 0 ? xs.map((v) => (v - lo) / span) : xs.map(() => 0);
  return { sampleCount: xs.length, audioModRateHz: reversalRateHz(norm, durationMs / 1000, 0.02), dspSpan: span };
}

export async function captureLiveDspTrajectoryProbe(capture, moduleKey, durationMs = 1200) {
  const res = capture ? await capture(moduleKey, durationMs) : null;
  if (!res || !Array.isArray(res.samples)) return null;
  return { moduleKey, ...summarizeDspTrajectory(res.samples, durationMs) };
}

export function installEossProbe({ getVaultBuffer, getTrackBuffer, getReverbDiagnostics, captureLiveOutput, captureStereoOutput, captureLiveDsp, getStoreEnabled, setTrackModuleMix, setTrackModuleEnabled, setTrackShaper, setTrackPanMode, setTrackPanCorridor } = {}) {
  if (!import.meta.env.DEV || typeof window === 'undefined') return;
  window.__EOSS_PROBE__ = Object.freeze({
    getVaultBufferStats: () => {
      const b = getVaultBuffer ? getVaultBuffer() : null;
      return summarizeBuffer(b?.samples ?? null, b?.sampleRate ?? null);
    },
    getReverbDiagnostics: () => (getReverbDiagnostics ? getReverbDiagnostics() : null),
    captureLiveAudio: (durationMs = 300) => (captureLiveOutput ? captureLiveOutput(durationMs) : null),
    captureStereoAudio: async (durationMs = 700, moduleKey = null) => captureStereoAudioProbe(captureStereoOutput, durationMs, moduleKey),
    captureLiveDspTrajectory: (moduleKey, durationMs = 1200) => captureLiveDspTrajectoryProbe(captureLiveDsp, moduleKey, durationMs),
    watchGhostNeedles: (moduleKey, durationMs = 700) => watchGhostNeedles(moduleKey, durationMs),
    setTrackShaper: (moduleId, patch) => (setTrackShaper ? setTrackShaper(moduleId, patch) : false),
    setTrackPanMode: (mode) => (setTrackPanMode ? setTrackPanMode(mode) : false),
    setTrackPanCorridor: (panLeft, panRight) => (setTrackPanCorridor ? setTrackPanCorridor(panLeft, panRight) : false),
    inspectLayout: () => inspectLayout({ getStoreEnabled }),
    setTrackModuleMix: (moduleId, mix) => (setTrackModuleMix ? setTrackModuleMix(moduleId, mix) : false),
    setTrackModuleEnabled: (moduleId, enabled) => (setTrackModuleEnabled ? setTrackModuleEnabled(moduleId, enabled) : false),
    getTrackBufferStats: (trackIndex = 0) => {
      const b = getTrackBuffer ? getTrackBuffer(trackIndex) : null;
      return summarizeBuffer(b?.samples ?? null, b?.sampleRate ?? null);
    }
  });
}

// Read-only 04 REVERB snapshot for the live SynthEngine: per-track flags, every live reverb wet / send gain,
// and whether each track's last render baked reverb (render state reverbState.baked, set in _renderTrackPCM as enableReverb && !skipReverb).
export function summarizeReverbDiagnostics(synth, tracks = [], selectedTrackId = null) {
  const gainOf = (node) => (node && node.gain ? node.gain.value : null);
  const trackRows = (tracks || []).map((t) => {
    const rev = t?.mappingModules?.reverb || {};
    const voice = synth?.trackVoices?.get(t.id) || null;
    const st = synth?._renderStates?.get(t.id) || null;
    const depths = voice?.modNodes?.reverbDepth || {};
    // Reverb-wet attenuverters are keyed by mod destination label (matches /RVB|REVERB/); collect every one that carries a stored reverb depth.
    const attenuverters = Object.entries(voice?.modNodes?.bySource || {}).flatMap(([sourceId, byDest]) =>
      Object.keys(byDest || {})
        .filter((destKey) => /RVB|REVERB/i.test(destKey) && depths[sourceId]?.[destKey] !== undefined)
        .map((destKey) => byDest[destKey])
    ).filter(Boolean);
    const shaper = voice?.reverbLive?.shaper || null;
    return {
      id: t.id,
      selected: t.id === selectedTrackId,
      enabled: Boolean(rev.enabled),
      mix: Number(rev.mix ?? 30),
      voiceReverbEnabled: voice ? voice.reverbEnabled === true : null,
      voiceReverbGain: gainOf(voice?.reverbGain),
      hasVoiceBuffer: Boolean(voice?.buffer),
      renderedWithReverb: st ? st.reverbState?.baked === true : null,
      reverbModDepth: Object.values(depths).flatMap((byDest) => Object.values(byDest || {})),
      reverbAttenuverterGain: attenuverters.map((n) => gainOf(n)),
      shaperEnabled: Boolean(shaper && shaper.enabled),
      shaperTarget: voice?.reverbLive?.shaperTarget ?? null,
      shaperDepth: Number(shaper?.depth) || 0
    };
  });
  return {
    tracks: trackRows,
    master: { wetGain: gainOf(synth?.wetGainNode), dryGain: gainOf(synth?.dryGainNode) }
  };
}
