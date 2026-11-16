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

export function installEossProbe({ getVaultBuffer, getTrackBuffer, getReverbDiagnostics, captureLiveOutput, getStoreEnabled, setTrackModuleMix } = {}) {
  if (!import.meta.env.DEV || typeof window === 'undefined') return;
  window.__EOSS_PROBE__ = Object.freeze({
    getVaultBufferStats: () => {
      const b = getVaultBuffer ? getVaultBuffer() : null;
      return summarizeBuffer(b?.samples ?? null, b?.sampleRate ?? null);
    },
    getReverbDiagnostics: () => (getReverbDiagnostics ? getReverbDiagnostics() : null),
    captureLiveAudio: (durationMs = 300) => (captureLiveOutput ? captureLiveOutput(durationMs) : null),
    inspectLayout: () => inspectLayout({ getStoreEnabled }),
    setTrackModuleMix: (moduleId, mix) => (setTrackModuleMix ? setTrackModuleMix(moduleId, mix) : false),
    getTrackBufferStats: (trackIndex = 0) => {
      const b = getTrackBuffer ? getTrackBuffer(trackIndex) : null;
      return summarizeBuffer(b?.samples ?? null, b?.sampleRate ?? null);
    }
  });
}

// Read-only 04 REVERB snapshot for the live SynthEngine: per-track flags, every live reverb wet / send gain,
// and whether each track's last render baked reverb (render state reverbState.enable === enableReverb).
export function summarizeReverbDiagnostics(synth, tracks = [], selectedTrackId = null) {
  const gainOf = (node) => (node && node.gain ? node.gain.value : null);
  const trackRows = (tracks || []).map((t) => {
    const rev = t?.mappingModules?.reverb || {};
    const voice = synth?.trackVoices?.get(t.id) || null;
    const st = synth?._renderStates?.get(t.id) || null;
    return {
      id: t.id,
      selected: t.id === selectedTrackId,
      enabled: Boolean(rev.enabled),
      mix: Number(rev.mix ?? 30),
      voiceReverbEnabled: voice ? voice.reverbEnabled === true : null,
      voiceReverbGain: gainOf(voice?.reverbGain),
      hasVoiceBuffer: Boolean(voice?.buffer),
      renderedWithReverb: st ? st.reverbState?.enable === true : null
    };
  });
  const labAuditions = Array.from(synth?._labAuditions || []).map((e) => ({
    wetGain: gainOf(e.wetGain),
    enabled: e.enabled()
  }));
  return {
    tracks: trackRows,
    master: { wetGain: gainOf(synth?.wetGainNode), dryGain: gainOf(synth?.dryGainNode) },
    labAuditions
  };
}
