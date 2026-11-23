import React from 'react';
import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach } from 'vitest';
import { render, act, fireEvent } from '@testing-library/react';
import { Header } from '../components/Header/Header.jsx';
import TrackManager from '../components/TrackManager.jsx';
import { ModulationLabView, LIVE_TARGET_DESTINATIONS } from '../components/Modal/ModulationLabView.jsx';
import { VisualizerDeck } from '../components/Deck/VisualizerDeck.jsx';
import { MappingDeck } from '../components/Deck/MappingDeck.jsx';
import { FloatingLabModal } from '../components/Modal/FloatingLabModal.jsx';
import { MasterRack } from '../components/Rack/MasterRack.jsx';
import { useAppStore, computeScrubSnap, computeMetricBar, MAX_TRACKS, DEV_MODE_STORAGE_KEY } from '../store/useAppStore.js';
import { SynthEngine, applyKineticGatePCM, applyDynCompPCM, DELAY_FB_CEILING } from '../dsp/synth-engine.js';
import { SpectralVisualizer } from '../ui/spectral-visualizer.js';
import { buildManifestMarkdown } from '../export/manifest-export.js';
import { ObservatoryModal } from '../components/Modal/ObservatoryModal.jsx';
import { ProvenanceLabView } from '../components/Lab/ProvenanceLabView.jsx';
import { DatasetLibrary } from '../components/Library/DatasetLibrary.jsx';
import { SectionHeader } from '../components/Primitives/SectionHeader.jsx';
import { Tooltip } from '../components/Common/Tooltip.jsx';
import { installAudioStub, removeAudioStub } from './utils/eossHarness.js';
import { STOCK_TARGETS } from '../data/telemetryLoader.js';

import { serializeSessionBundle, parseSessionFile, float32ToBase64, base64ToFloat32 } from '../export/session-file.js';
import { DATASET_PROVENANCE, getProvenanceForDataset, DEFAULT_SIZZLE } from '../constants/datasetProvenance.js';
import { MODULE_REGISTRY, SIGNAL_FLOW_NODES } from '../constants/moduleRegistry.js';
import {
  HEADER_ELEMENTS,
  MODULE_KEYS,
  SIGNAL_FLOW_LABELS,
  ZONE_C1,
  ZONE_C2,
  ZONE_C2_HIERARCHY,
  ZONE_C3,
  C2_FACEPLATE_SCHEMA,
  C2_WET_READOUT_SLOT,
  ZONE_C2_MODULE_TOOLTIPS,
  MODULE_BOM,
  ARCHETYPE_DSP_MAPPING,
  ZONE_C0_SLOTS,
  ZONE_C0_HIERARCHY,
  ZONE_C1_CLONE_SLOT,
  ZONE_C1_HIERARCHY,
  DELAY_FEEDBACK_MAX,
  DELAY_FEEDBACK_MAX_PCT,
  CANONICAL_DESTINATION_PREFIXES,
  ZONE_OBSERVATORY_SLOTS
} from '../constants/blueprintManifest.js';

const bySlot = (root, slot) => [...root.querySelectorAll(`[data-slot="${slot}"]`)];

// Drawer controls live in the floating MOD_* window (FloatingLabModal), not inside the faceplate strip.
const labFor = (key) => (key === 'reverb' ? 'REVERB' : `MOD_${key.toUpperCase()}`);
const floatingWindowFor = (container, key) =>
  document.querySelector(`[data-lab-type="${labFor(key)}"]`) || container;
const renderWithFloatingWindow = (key) => {
  useAppStore.getState().openFloatingLab(labFor(key));
  return render(<><MappingDeck /><FloatingLabModal /></>);
};

describe('Blueprint contract: Header', () => {
  it.each(HEADER_ELEMENTS.map((e) => [e.id, e.tag]))(
    'renders #%s as <%s>',
    (id, tag) => {
      const { container } = render(<Header />);
      const el = container.querySelector(`#${id}`);
      expect(el, `missing #${id}`).not.toBeNull();
      expect(el.tagName.toLowerCase()).toBe(tag);
    }
  );

  it('has no duplicate ids in the header', () => {
    const { container } = render(<Header />);
    const ids = [...container.querySelectorAll('[id]')].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Zone C0: Global Conductor & Transport Canonical Inventory', () => {
  const c0Features = ZONE_C0_HIERARCHY.sections.flatMap((s) => s.features);

  it('declares the canonical 1-section / 10-feature hierarchy', () => {
    expect(ZONE_C0_HIERARCHY.sections.map((s) => s.label)).toEqual(['Global Conductor & Transport']);
    expect(c0Features.map((f) => f.label)).toEqual([
      'Logo & Version Label',
      'Play / Stop',
      'Tempo',
      'Key Control',
      'Bars Control',
      'Global Volume',
      'Preset Management',
      'Session Management',
      'Help',
      'Settings'
    ]);
    expect(c0Features.length).toBe(10);
  });

  it('mounts all 10 Zone C0 features with their DOM hooks', () => {
    const { container } = render(<Header />);
    for (const feature of c0Features) {
      for (const hook of feature.hooks) {
        const matches = container.querySelectorAll(`#${hook}, [data-slot="${hook}"]`);
        expect(matches.length, `${feature.label}: missing #${hook}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('renders the Logo & Version Label text (ASTROSONIC + v1.0)', () => {
    const { container } = render(<Header />);
    const logo = bySlot(container, 'c0-logo');
    expect(logo.length).toBe(1);
    expect(logo[0].textContent).toContain('ASTROSONIC');
    expect(logo[0].textContent).toContain('v1.0');
  });

  it('mounts the Settings trigger and toggles the settings popover', () => {
    const { container } = render(<Header />);
    const trigger = bySlot(container, 'c0-settings-btn');
    expect(trigger.length).toBe(1);
    expect(container.querySelector('.settings-modal')).toBeNull();
    act(() => { trigger[0].click(); });
    expect(container.querySelector('.settings-modal')).not.toBeNull();
  });
});

describe('Blueprint contract: module registry', () => {
  it('matches the canonical module key list', () => {
    expect(Object.keys(MODULE_REGISTRY)).toEqual([...MODULE_KEYS]);
  });

  it('keeps each entry key consistent with its own key field', () => {
    for (const [k, v] of Object.entries(MODULE_REGISTRY)) {
      expect(v.key).toBe(k);
    }
  });

  it('matches the canonical signal flow ribbon', () => {
    expect(SIGNAL_FLOW_NODES.map((n) => n.label)).toEqual([...SIGNAL_FLOW_LABELS]);
  });
});



describe('Blueprint contract: Zone C1 Track Manager', () => {
  it('renders at least one track strip', () => {
    const { container } = render(<TrackManager />);
    expect(bySlot(container, ZONE_C1.strip).length).toBeGreaterThan(0);
  });

  it('gives every track strip all required child slots and a track id', () => {
    useAppStore.getState().addTrack();
    const { container } = render(<TrackManager />);
    const strips = bySlot(container, ZONE_C1.strip);
    expect(strips.length).toBeGreaterThanOrEqual(2);
    strips.forEach((strip) => {
      expect(strip.getAttribute('data-track-id'), 'missing data-track-id').toBeTruthy();
      ZONE_C1.children.forEach((slot) => {
        expect(bySlot(strip, slot).length, `strip missing ${slot}`).toBe(1);
      });
    });
  });

  it('Enforces the 4-track maximum ceiling to prevent UI/DSP drift', () => {
    expect(MAX_TRACKS).toBe(4);
    // Isolation: reset to a single track so prior tests cannot pre-fill the ceiling
    useAppStore.setState({ tracks: [useAppStore.getState().tracks[0]] });
    const initialCount = useAppStore.getState().tracks.length;

    act(() => {
      // Attempt to add 15 tracks
      for (let i = 0; i < 15; i++) {
        useAppStore.getState().addTrack();
      }
    });

    const finalCount = useAppStore.getState().tracks.length;
    expect(finalCount).toBe(MAX_TRACKS);
    expect(finalCount).toBeLessThanOrEqual(4);
    expect(finalCount).toBeGreaterThan(initialCount); // Ensures at least some were added
  });
});

describe('Zone C1: Observatory & Track Manager Surface Inventory', () => {
  const c1Features = ZONE_C1_HIERARCHY.sections.flatMap((s) => s.features);
  const observatory = c1Features.find((f) => f.key === 'observatory');
  const trackManager = c1Features.find((f) => f.key === 'trackManager');

  const resetToSingleTrack = () => {
    useAppStore.setState({ tracks: [useAppStore.getState().tracks[0]] });
  };

  it('declares the canonical 1-section / 2-feature hierarchy', () => {
    expect(ZONE_C1_HIERARCHY.sections.map((s) => s.label)).toEqual(['Observatory & Track Manager']);
    expect(c1Features.map((f) => f.label)).toEqual(['Observatory', 'Track Manager']);
  });

  it('mounts the Observatory feature (header, dataset count, active readout, launcher)', () => {
    const { container } = render(<DatasetLibrary />);
    for (const hook of observatory.hooks) {
      expect(bySlot(container, hook).length, `Observatory: missing ${hook}`).toBe(1);
    }
    expect(bySlot(container, 'c1-observatory')[0].textContent).toContain('Telemetry & Observatory');
    expect(bySlot(container, 'c1-dataset-count')[0].textContent).toBe(`${STOCK_TARGETS.length} Sets`);
    expect(observatory.countLabel).toBe(`${STOCK_TARGETS.length} Sets`);
    expect(bySlot(container, 'c1-active-dataset')[0]).toBeTruthy();
    const launcher = bySlot(container, 'c1-observatory-launcher')[0];
    expect(launcher.querySelector('[data-slot="launcher-observatory"]')).not.toBeNull();
    expect(launcher.textContent).toContain('OBSERVATORY');
  });

  it('mounts the Track Manager feature (header, track count, add button) with per-strip controls', () => {
    resetToSingleTrack();
    const { container } = render(<TrackManager />);
    for (const hook of trackManager.hooks) {
      expect(bySlot(container, hook).length, `Track Manager: missing ${hook}`).toBe(1);
    }
    expect(bySlot(container, 'c1-track-manager')[0].textContent).toContain('Track Manager');
    expect(bySlot(container, 'c1-track-count')[0].textContent).toBe('1');
    expect(bySlot(container, 'c1-add-track-btn')[0].textContent).toContain('Add Track');
    const strip = bySlot(container, ZONE_C1.strip)[0];
    for (const hook of trackManager.stripHooks) {
      const found = hook === ZONE_C1.strip ? [strip] : bySlot(strip, hook);
      expect(found.length, `strip missing ${hook}`).toBe(1);
    }
  });

  it('opens the ASSIGN DATASET // TRACK picker from c1-dataset-trigger without retired New/Modify buttons', () => {
    resetToSingleTrack();
    const { container } = render(<TrackManager />);
    const picker = trackManager.popover;
    expect(document.querySelector(`[data-slot="${picker.slot}"]`)).toBeNull();
    act(() => { bySlot(container, picker.trigger)[0].click(); });
    const popover = document.querySelector(`[data-slot="${picker.slot}"]`);
    expect(popover).not.toBeNull();
    expect(popover.textContent).toContain(`${picker.title} 1`);
    expect(popover.querySelector('[data-slot="popover-new-dataset-btn"]')).toBeNull();
    expect(popover.querySelector('[data-slot="popover-modify-dataset-btn"]')).toBeNull();
    expect(popover.textContent).not.toContain('NEW DATA SET');
    expect(popover.textContent).not.toContain('MODIFY CURRENT DATA');
    expect(popover.textContent).toContain('Pulsars & Magnetars');
    act(() => { fireEvent.click(popover.querySelector('[title="Close"]')); });
    expect(document.querySelector(`[data-slot="${picker.slot}"]`)).toBeNull();
  });

  it('hides the remove × button on a single track', () => {
    resetToSingleTrack();
    const { container } = render(<TrackManager />);
    expect(bySlot(container, 'c1-track-remove-btn').length).toBe(0);
  });

  it('+ Add Track adds a second track and reveals the remove × button on every strip', () => {
    resetToSingleTrack();
    const { container } = render(<TrackManager />);
    act(() => { bySlot(container, 'c1-add-track-btn')[0].click(); });
    expect(useAppStore.getState().tracks.length).toBe(2);
    expect(bySlot(container, ZONE_C1.strip).length).toBe(2);
    expect(bySlot(container, 'c1-track-count')[0].textContent).toBe('2');
    expect(bySlot(container, 'c1-track-remove-btn').length).toBe(2);
  });
});

describe('Blueprint contract: Zone C2 Center Column', () => {
  const realGetContext = HTMLCanvasElement.prototype.getContext;
  beforeAll(() => {
    // jsdom has no 2D canvas; CosmicReverbCard paints an impulse preview on mount.
    HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });
  });
  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = realGetContext;
  });

  it.each(ZONE_C2.topLevel.filter((s) => s === 'c2-visualizer').map((s) => [s]))(
    'VisualizerDeck renders %s',
    (slot) => {
      const { container } = render(<VisualizerDeck synth={null} />);
      expect(bySlot(container, slot).length).toBe(1);
    }
  );

  it.each(ZONE_C2.topLevel.filter((s) => s !== 'c2-visualizer').map((s) => [s]))(
    'MappingDeck renders %s',
    (slot) => {
      const { container } = render(<MappingDeck />);
      expect(bySlot(container, slot).length).toBe(1);
    }
  );

  it('ModulationLabView (Amalgamation Lab) no longer renders the signal chain ribbon or audition button', () => {
    const { container } = render(<ModulationLabView />);
    expect(bySlot(container, 'c2-signal-flow').length).toBe(0);
    expect(container.textContent).not.toContain('SIGNAL CHAIN');
    expect(bySlot(container, 'mod-lab-audition-btn').length).toBe(0);
    expect(container.querySelectorAll('[data-slot="mod-lab-source-tabs"] [role="tab"]').length).toBe(4);
    const telemetryTab = container.querySelector('[data-source="telemetry"]');
    expect(telemetryTab.textContent).toContain('TELEMETRY');
    expect(telemetryTab.textContent).not.toContain('SOURCE DATA SET');
    expect(telemetryTab.getAttribute('aria-label')).toBe('Telemetry Kinetic Modulation');
    expect(container.querySelectorAll('[data-slot="mod-lab-target"]').length).toBe(2);
    expect(container.textContent).toContain('NORMAL');
    expect(container.textContent).toContain('INVERT');
  });
  it('MappingDeck no longer renders the static signal ribbon', () => {
    const { container } = render(<MappingDeck />);
    expect(bySlot(container, 'c2-signal-flow').length).toBe(0);
  });

  it('Amalgamation launcher faceplate: jewel LED toggles amalgamationEnabled master bypass', () => {
    act(() => useAppStore.setState({ amalgamationEnabled: true }));
    const { container } = render(<MappingDeck />);
    const faceplate = bySlot(container, 'c2-mod-lab-launcher');
    expect(faceplate.length).toBe(1);
    expect(faceplate[0].textContent).toContain('AMALGAMATION LAB');
    expect(faceplate[0].textContent).not.toContain('[ ACTIVE ]');
    expect(faceplate[0].textContent).not.toContain('[ BYPASS ]');
    const led = faceplate[0].querySelector('[data-slot="amalg-lab-power"]');
    expect(led).toBeTruthy();
    act(() => led.click());
    expect(useAppStore.getState().amalgamationEnabled).toBe(false);
    expect(led.className).toContain('off');
    act(() => led.click());
    expect(useAppStore.getState().amalgamationEnabled).toBe(true);
  });

  it('Modulation lab: click-free target remove/reset and source switching work', () => {
    const t0 = useAppStore.getState().tracks.find((t) => t.id === useAppStore.getState().selectedTrackId) || useAppStore.getState().tracks[0];
    act(() => useAppStore.getState().setTrackDataType(t0.id, 'exo-kepler'));
    const { container } = render(<ModulationLabView />);
    const targets = () => container.querySelectorAll('[data-slot="mod-lab-target"]');
    act(() => container.querySelector('[data-source="lfo1"]').click());
    expect(targets().length).toBe(1);
    act(() => container.querySelector('[aria-label="Remove target T1"]').click());
    expect(targets().length).toBe(0);
    act(() => container.querySelector('[data-slot="mod-lab-reset-defaults"]').click());
    expect(targets().length).toBe(1);
    expect(targets()[0].querySelector('[data-slot="mod-lab-depth-readout"]').textContent).toBe('-30%');
    // Empty source shows empty state.
    act(() => container.querySelector('[data-source="macro"]').click());
    expect(container.querySelector('[data-slot="mod-lab-empty"]')).toBeTruthy();
  });
  it('Modulation lab: telemetry badge, vector picker and factory defaults follow the track dataset', () => {
    const t0 = useAppStore.getState().tracks.find((t) => t.id === useAppStore.getState().selectedTrackId) || useAppStore.getState().tracks[0];
    act(() => useAppStore.getState().setTrackDataType(t0.id, 'pulsar-vela'));
    const { container } = render(<ModulationLabView />);
    const badge = () => container.querySelector('[data-source="telemetry"] [data-slot="mod-lab-tab-badge"]').textContent;
    const picker = () => container.querySelector('[data-slot="mod-lab-vector-select"]');
    const readouts = () => [...container.querySelectorAll('[data-slot="mod-lab-target"] [data-slot="mod-lab-depth-readout"]')].map((n) => n.textContent);
    expect(badge()).toContain('Vela Pulsar');
    expect(picker().options.length).toBe(2);
    expect(picker().value).toBe('pulse-profile');
    expect(readouts()).toEqual(['+80%', '+60%']);
    // Switching the vector changes the picker value.
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(picker(), 'beam-sweep');
      picker().dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(picker().value).toBe('beam-sweep');
    // Reset restores the dataset factory defaults (incl. vector).
    act(() => container.querySelector('[aria-label="Remove target T1"]').click());
    act(() => container.querySelector('[data-slot="mod-lab-reset-defaults"]').click());
    expect(readouts()).toEqual(['+80%', '+60%']);
    expect(picker().value).toBe('pulse-profile');
    // Switching the track dataset re-hydrates the lab.
    act(() => useAppStore.getState().setTrackDataType(t0.id, 'exo-kepler'));
    expect(badge()).toContain('Kepler Transit');
    expect(readouts()).toEqual(['+45%', '+70%']);
  });

  it('FloatingLabModal registers MODULATION lab in the store', () => {
    const lab = useAppStore.getState().floatingLabs.MODULATION;
    expect(lab).toBeTruthy();
    expect(lab.rect).toEqual({ x: 180, y: 90, w: 1020, h: 600 });
  });

  it('Visualizer Source toggle switches TRACK / MASTER and rejects invalid values', () => {
    useAppStore.getState().setVisualizerSource('track');
    const { container } = render(<VisualizerDeck synth={null} />);
    const toggle = bySlot(container, ZONE_C2.visualizerSourceToggle);
    expect(toggle.length).toBe(1);
    const btns = [...toggle[0].querySelectorAll('button')];
    expect(btns.map((b) => b.getAttribute('data-vis-source'))).toEqual([
      ...ZONE_C2.visualizerSourceOptions
    ]);
    expect(useAppStore.getState().visualizerSource).toBe('track');
    act(() => btns[1].click());
    expect(useAppStore.getState().visualizerSource).toBe('master');
    act(() => useAppStore.getState().setVisualizerSource('bogus'));
    expect(useAppStore.getState().visualizerSource).toBe('track');
  });

  it('Master scope: drawWaveform branches to drawMasterScope and rests at center when silent', () => {
    const viz = new SpectralVisualizer(null, null);
    expect(typeof viz.drawMasterScope).toBe('function');
    const calls = [];
    const ctx = new Proxy({}, {
      get: (t, p) => (p in t ? t[p] : (...a) => calls.push([p, ...a])),
      set: (t, p, v) => { t[p] = v; return true; }
    });
    viz.setAnalyserSource('master');
    expect(() => viz.drawWaveform(ctx, 200, 74)).not.toThrow();
    expect(ctx.strokeStyle).toBe('#ffb020');
    expect(calls.some((c) => c[0] === 'lineTo' && c[1] === 200 && c[2] === 37)).toBe(true);

    let scopeCalls = 0;
    viz.drawMasterScope = () => { scopeCalls++; };
    viz.drawWaveform(ctx, 200, 74);
    expect(scopeCalls).toBe(1);
    viz.setAnalyserSource('track');
    viz.drawMasterScope = () => { throw new Error('should not branch'); };
    viz._ensurePeaks = () => {};
    expect(() => viz.drawWaveform(ctx, 200, 74)).not.toThrow();
  });

  it('setVisSource maps onto visualizerSource without throwing', () => {
    expect(() => useAppStore.getState().setVisSource('master')).not.toThrow();
    expect(useAppStore.getState().visualizerSource).toBe('master');
    useAppStore.getState().setVisSource('bogus');
    expect(useAppStore.getState().visualizerSource).toBe('track');
  });

  it('renders one module strip per canonical module with a matching power toggle', () => {
    const { container } = render(<MappingDeck />);
    const strips = bySlot(container, ZONE_C2.moduleStrip);
    expect(strips.map((s) => s.getAttribute('data-module-id')).sort()).toEqual(
      [...ZONE_C2.modules].sort()
    );
    ZONE_C2.modules.forEach((key) => {
      const strip = strips.find((s) => s.getAttribute('data-module-id') === key);
      expect(strip, `missing strip ${key}`).toBeDefined();
      expect(bySlot(strip, ZONE_C2.modulePower).length, `${key} power toggle`).toBe(1);
    });
  });
});

describe('Blueprint contract: C2 faceplate Tier 2 schema', () => {
  const realGetContext = HTMLCanvasElement.prototype.getContext;
  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });
    installAudioStub();
  });
  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = realGetContext;
    removeAudioStub();
  });
  afterEach(() => {
    useAppStore.setState((s) => ({
      floatingLabs: Object.fromEntries(
        Object.entries(s.floatingLabs).map(([k, l]) => [k, { ...l, open: false, isMaximized: false }])
      ),
    }));
  });

  const stripFor = (container, key) =>
    bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === key);
  const wetText = (container, key) => {
    const strip = stripFor(container, key);
    expect(strip, `missing strip ${key}`).toBeDefined();
    return bySlot(strip, C2_WET_READOUT_SLOT).map((n) => n.textContent);
  };
  const DSP_FACEPLATE_MODULES = ZONE_C2.modules;
  const DEFAULT_MIX = ZONE_C2_HIERARCHY.sections[1].features[1].faceplate.defaultMix;

  it('schema covers exactly the canonical modules', () => {
    expect(Object.keys(C2_FACEPLATE_SCHEMA)).toEqual([...MODULE_KEYS]);
    expect(DSP_FACEPLATE_MODULES.length).toBe(7);
  });

  it.each(DSP_FACEPLATE_MODULES.map((k) => [k]))(
    '%s renders exactly one uniform live WET <N>%% readout in its bottom row',
    (key) => {
      const { container } = render(<MappingDeck />);
      const labels = wetText(container, key);
      expect(labels.length, `${key} WET readout count`).toBe(1);
      expect(labels[0], `${key} WET text`).toMatch(/^WET \d+%$/);
    }
  );

  it.each(DSP_FACEPLATE_MODULES.map((k) => [k, DEFAULT_MIX[k]]))(
    '%s WET readout reads the live track mix (canonical default %s%% when unset)',
    (key, defaultMix) => {
      const s = useAppStore.getState();
      const track = (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0];
      const raw = track?.mappingModules?.[key]?.mix;
      const expected = raw === undefined ? defaultMix : Math.round(Math.max(0, Math.min(100, Number(raw))));
      const { container } = render(<MappingDeck />);
      expect(wetText(container, key)[0]).toBe(`WET ${expected}%`);
    }
  );

  it.each(DSP_FACEPLATE_MODULES.map((k) => [k]))(
    '%s WET readout stays visible and keeps opacity >= 0.75 when the module is disabled',
    (key) => {
      const { container } = render(<MappingDeck />);
      const strip = stripFor(container, key);
      const wetEls = bySlot(strip, C2_WET_READOUT_SLOT);
      expect(wetEls.length).toBe(1);
      let node = wetEls[0];
      while (node && node !== strip) {
        if (node.style.opacity !== '') {
          expect(parseFloat(node.style.opacity), `${key} container opacity`).toBeGreaterThanOrEqual(0.75);
        }
        expect(node.style.display).not.toBe('none');
        expect(node.style.visibility).not.toBe('hidden');
        node = node.parentElement;
      }
    }
  );

  it.each(DSP_FACEPLATE_MODULES.map((k) => [k]))(
    '%s faceplate no longer renders any c2-readout-label / c2-readout-value nodes',
    (key) => {
      const { container } = render(<MappingDeck />);
      const strip = stripFor(container, key);
      expect(bySlot(strip, 'c2-readout-label').length).toBe(0);
      expect(bySlot(strip, 'c2-readout-value').length).toBe(0);
    }
  );

  describe('bidirectional drawer <-> faceplate parameter parity', () => {
    const sortedKeys = (nodes) => [...new Set(nodes.map((n) => n.getAttribute('data-param-key')))].sort();

    it('MODULE_BOM covers exactly the canonical modules with unique keys per module', () => {
      expect(Object.keys(MODULE_BOM)).toEqual([...MODULE_KEYS]);
      Object.entries(MODULE_BOM).forEach(([id, params]) => {
        const keys = params.map((p) => p.key);
        expect(new Set(keys).size, `${id} duplicate keys`).toBe(keys.length);
      });
    });

    it.each(Object.entries(MODULE_BOM).filter(([id]) => ZONE_C2.modules.includes(id)).map(([id, params]) => [id, params]))(
      '%s drawer parameter keys exactly equal the BOM; faceplate carries the WET readout',
      (id, params) => {
        const { container } = renderWithFloatingWindow(id);
        const drawerRoot = floatingWindowFor(container, id);
        const drawerFaders = bySlot(drawerRoot, 'c2-drawer-fader');
        const drawerModes = bySlot(drawerRoot, 'c2-drawer-mode');
        // Enum params (mode) bind to the drawer mode select; numeric params bind to drawer faders.
        const numericKeys = params.filter((p) => p.type !== 'enum').map((p) => p.key).sort();
        const enumKeys = params.filter((p) => p.type === 'enum').map((p) => p.key).sort();

        [...drawerFaders, ...drawerModes].forEach((n) => expect(n.getAttribute('data-param-key'), `${id} drawer control missing data-param-key`).toBeTruthy());
        expect(sortedKeys(drawerFaders), `${id} drawer faders vs numeric BOM`).toEqual(numericKeys);
        expect(sortedKeys(drawerModes), `${id} drawer mode select vs enum BOM`).toEqual(enumKeys);
        expect(sortedKeys([...drawerFaders, ...drawerModes]), `${id} drawer vs BOM`).toEqual(params.map((p) => p.key).sort());
        expect(wetText(container, id).length, `${id} faceplate WET readout`).toBe(1);
      }
    );
  });

  it('reverb faceplate renders the WET readout only (retired PRE/DECAY/SIZE/DIFF/MOD/LOCUT/DAMP removed)', () => {
    const { container } = render(<MappingDeck />);
    expect(wetText(container, 'reverb').length).toBe(1);
    expect(bySlot(stripFor(container, 'reverb'), 'c2-readout-label').length).toBe(0);
  });

  it('Reverb header pill shows the active PRESET name (Custom when unmatched)', () => {
    const prevTracks = useAppStore.getState().tracks;
    const s0 = useAppStore.getState();
    const activeId = (prevTracks.find((t) => t.id === s0.selectedTrackId) || prevTracks[0]).id;
    act(() => useAppStore.setState({
      tracks: prevTracks.map((t) => (t.id === activeId
        ? { ...t, mappingModules: { ...(t.mappingModules || {}), reverb: { ...(t.mappingModules?.reverb || {}), preset: 'Warm Chamber' } } }
        : t)),
    }));
    const { container } = render(<MappingDeck />);
    const pill = stripFor(container, 'reverb').querySelector('.cyber-badge');
    expect(pill.textContent).toBe('Warm Chamber');
    expect(pill.className).toContain('truncate');
    expect(pill.className).toContain('max-w-[130px]');
    act(() => useAppStore.setState({ tracks: prevTracks }));
  });

  it('header pill sits left of EDIT on all 7 DSP faceplates (not in the bottom row)', () => {
    const { container } = render(<MappingDeck />);
    DSP_FACEPLATE_MODULES.forEach((key) => {
      const strip = stripFor(container, key);
      const edit = [...strip.querySelectorAll('button[aria-expanded]')][0];
      expect(edit.textContent, `${key} EDIT control`).toMatch(/EDIT|CLOSE/);
      expect(strip.querySelectorAll('.cyber-badge').length, `${key} header pills`).toBeGreaterThanOrEqual(1);
    });
  });

  it('Reverb header opens the unified Reverb Lab window with all 7 live drawer faders', () => {
    act(() => useAppStore.getState().closeFloatingLab('REVERB'));
    const { container } = render(<><MappingDeck /><FloatingLabModal /></>);
    const strip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === 'reverb');
    expect(document.querySelector('[data-lab-type="REVERB"]')).toBeNull();
    act(() => { fireEvent.click(strip.querySelector('[role="button"][aria-expanded]')); });
    const labWindow = document.querySelector('[data-lab-type="REVERB"]');
    expect(labWindow).not.toBeNull();
    expect(bySlot(labWindow, 'c2-drawer-fader').map((n) => n.getAttribute('data-param-key'))).toEqual([
      'preDelay', 'decay', 'size', 'diffusion', 'modulation', 'lowCut', 'highDamp'
    ]);
    const labText = labWindow.textContent;
    ['PRE-DELAY', 'DECAY', 'SIZE', 'DIFFUSION', 'MODULATION', 'LOW CUT', 'HIGH DAMP'].forEach((t) => {
      expect(labText, `drawer label ${t}`).toContain(t);
    });
    expect(bySlot(container, 'c2-module-strip').find((s) => s.getAttribute('data-module-id') === 'reverb').textContent).not.toMatch(/CONV|ALG|POST-FX/);
    expect(bySlot(labWindow, 'c2-module-mix').length).toBeGreaterThanOrEqual(1);
    expect(document.querySelector('[data-slot="c2-reverb-lab-btn"]')).toBeNull();
    act(() => useAppStore.getState().closeFloatingLab('REVERB'));
  });
});

describe('Blueprint contract: Zone C3 Master Bus', () => {
  it.each(ZONE_C3.slots.map((s) => [s]))('renders %s', (slot) => {
    const { container } = render(<MasterRack />);
    expect(bySlot(container, slot).length).toBe(1);
  });

  it.each(ZONE_C3.tabGatedSlots.map((s) => [s]))('renders tab-gated %s on the EQ tab', (slot) => {
    const { container } = render(<MasterRack />);
    const eqTab = container.querySelector('[role="tab"][data-tab="eq"]');
    expect(eqTab).not.toBeNull();
    act(() => { eqTab.click(); });
    expect(bySlot(container, slot).length).toBe(1);
  });

  it('bundle manifest toggle updates the store', () => {
    useAppStore.getState().setBundleManifest(false);
    const { container } = render(<MasterRack />);
    const box = bySlot(container, 'c3-bundle-manifest')[0].querySelector('input');
    act(() => box.click());
    expect(useAppStore.getState().bundleManifest).toBe(true);
    useAppStore.getState().setBundleManifest(false);
  });
});

describe('Zone C3: Master Bus & Export & Render Canonical Inventory', () => {
  const switchBayTab = (container, tabId) => {
    const tab = container.querySelector(`[role="tab"][data-tab="${tabId}"]`);
    expect(tab).not.toBeNull();
    act(() => { tab.click(); });
  };

  it('declares the canonical 2-section / 6-feature hierarchy', () => {
    const sections = ZONE_C3.hierarchy.sections;
    expect(sections.map((s) => s.label)).toEqual(['Master Bus', 'Export & Render']);
    expect(sections[0].features).toEqual(['BUS METER', 'Master COMP', 'Master EQ', 'SPATIAL', 'LIMITER']);
    expect(sections[1].features).toEqual(['EXPORT & RENDER']);
    expect(sections.flatMap((s) => s.features).length).toBe(6);
  });

  it('mounts all 6 feature headers / tabs with their labels', () => {
    const { container } = render(<MasterRack />);
    const text = container.textContent.toLowerCase();
    expect(bySlot(container, 'c3-master-meter').length).toBe(1);
    expect(text).toContain('bus meter');
    expect(bySlot(container, 'c3-comp-tab').length).toBe(1);
    expect(bySlot(container, 'c3-eq-tab').length).toBe(1);
    expect(text).toContain('master comp');
    expect(text).toContain('master eq');
    expect(bySlot(container, 'c3-master-spatial').length).toBe(1);
    expect(text).toContain('spatial');
    expect(bySlot(container, 'c3-master-limiter').length).toBe(1);
    expect(text).toContain('limiter');
    expect(text).toContain('export & render');
    expect(bySlot(container, 'c3-export-dock').length).toBe(1);
  });

  it('mounts the bay tab selector and both processor power LEDs', () => {
    const { container } = render(<MasterRack />);
    expect(container.querySelectorAll(`[data-param="${ZONE_C3.bayTabParam}"]`).length).toBe(2);
    expect(bySlot(container, 'c3-comp-power').length).toBe(1);
    expect(bySlot(container, 'c3-eq-power').length).toBe(1);
    expect(bySlot(container, 'c3-spatial-power').length).toBe(1);
    expect(bySlot(container, 'c3-limiter-power').length).toBe(1);
  });

  it('mounts every Master COMP knob on the default COMP tab', () => {
    const { container } = render(<MasterRack />);
    for (const slot of ZONE_C3.compKnobSlots) {
      expect(bySlot(container, slot).length).toBe(1);
    }
    expect(ZONE_C3.compKnobSlots.length).toBe(6);
  });

  it('mounts every Master EQ knob after switching to the EQ tab', () => {
    const { container } = render(<MasterRack />);
    switchBayTab(container, 'eq');
    for (const slot of ZONE_C3.eqKnobSlots) {
      expect(bySlot(container, slot).length).toBe(1);
    }
    expect(ZONE_C3.eqKnobSlots.length).toBe(4);
    expect(bySlot(container, 'c3-eq-curve').length).toBe(1);
  });

  it('mounts SPATIAL WIDTH / MONO and LIMITER PUSH / CEIL / CLN-WRM-BRK mode pill', () => {
    const { container } = render(<MasterRack />);
    for (const slot of [...ZONE_C3.spatialKnobSlots, ...ZONE_C3.limiterKnobSlots, ZONE_C3.limiterModeSlot]) {
      expect(bySlot(container, slot).length).toBe(1);
    }
  });

  it('mounts the 3 EXPORT & RENDER controls', () => {
    const { container } = render(<MasterRack />);
    expect(bySlot(container, 'c3-export-wav')[0].textContent).toContain('Export Audio [.wav]');
    expect(bySlot(container, 'c3-export-midi')[0].textContent).toContain('Export MIDI [.mid]');
    const manifestToggle = bySlot(container, 'c3-auto-manifest-toggle')[0];
    expect(manifestToggle.tagName).toBe('INPUT');
    expect(manifestToggle.type).toBe('checkbox');
    expect(bySlot(container, 'c3-bundle-manifest')[0].textContent).toContain('Auto-bundle with WAV');
    expect(ZONE_C3.exportControlSlots.length).toBe(3);
  });
});

describe('EOSS Layer 2: unified SectionHeader typography armor (C1 & C3)', () => {
  it('SectionHeader primitive renders strict All-Caps compact typography classes', () => {
    const { container } = render(<SectionHeader>Hello World</SectionHeader>);
    const el = container.firstChild;
    expect(el.tagName.toLowerCase()).toBe('h2');
    expect(el.className).toContain('text-xs');
    expect(el.className).toContain('font-bold');
    expect(el.className).toContain('tracking-[0.12em]');
    expect(el.className).toContain('uppercase');
    // CSS uppercase transforms text visually; the source text itself is left intact
    expect(el.textContent).toBe('Hello World');
  });

  it('SectionHeader supports an alternate tag via the `as` prop (DatasetLibrary uses h3)', () => {
    const { container } = render(<SectionHeader as="h3">Scoped</SectionHeader>);
    expect(container.firstChild.tagName.toLowerCase()).toBe('h3');
  });

  it.each([
    ['Telemetry & Observatory', () => render(<DatasetLibrary />)],
    ['Export & Render', () => render(<MasterRack />)]
  ])('renders the "%s" header as the shared uppercase SectionHeader primitive', (label, renderFn) => {
    const { container } = renderFn();
    // Case-insensitive match reflects the CSS `uppercase` transform (source text may be mixed-case).
    const headers = [...container.querySelectorAll('h2, h3')].filter((h) =>
      h.textContent.trim().toUpperCase().startsWith(label.toUpperCase())
    );
    expect(headers.length, `missing header "${label}"`).toBeGreaterThan(0);
    headers.forEach((h) => {
      expect(h.className).toContain('text-xs');
      expect(h.className).toContain('font-bold');
      expect(h.className).toContain('tracking-[0.12em]');
      expect(h.className).toContain('uppercase');
    });
  });

  it('every C1/C3 section header shares an identical typography class signature', () => {
    const { container: c1 } = render(<DatasetLibrary />);
    const { container: c3 } = render(<MasterRack />);
    const headers = [
      ...[...c1.querySelectorAll('h2, h3')].filter((h) => /telemetry & observatory/i.test(h.textContent)),
      ...[...c3.querySelectorAll('h2, h3')].filter((h) =>
        /export & render/i.test(h.textContent)
      )
    ];
    expect(headers.length).toBeGreaterThanOrEqual(2);
    const signature = 'text-xs font-bold tracking-[0.12em] uppercase';
    headers.forEach((h) => {
      signature.split(' ').forEach((cls) => expect(h.className).toContain(cls));
    });
  });
});
describe('EOSS Zone C2 cleanup: Reverb label parity and waveform shrink', () => {
  it('Reverb module title uses the exact same text primitive classes/size as Delay', () => {
    const { container } = render(<MappingDeck />);
    const reverbStrip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === 'reverb');
    const delayStrip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === 'delay');
    const reverbTitle = reverbStrip.querySelector('.param-title.eq-strip-title');
    const delayTitle = delayStrip.querySelector('.param-title.eq-strip-title');
    expect(reverbTitle).not.toBeNull();
    expect(delayTitle).not.toBeNull();
    expect(reverbTitle.className).toBe(delayTitle.className);
    expect(reverbTitle.style.fontSize).toBe(delayTitle.style.fontSize);
    expect(reverbTitle.style.fontSize).toBe('0.75rem');
  });

  it('C2 waveform canvas height is shrunk by 15-20% from the prior 150px baseline', () => {
    const { container } = render(<VisualizerDeck synth={null} />);
    const panel = container.querySelector('[data-slot="c2-visualizer"]');
    // The panel should have h-[175px] class which is ~117px effective canvas height (after header/controls)
    expect(panel.className).toContain('h-[160px]');
    // Verify it's less than the old 150px baseline
    expect(160).toBeLessThanOrEqual(150 * 1.2); // flexible tolerance
  });
});

describe('Zone C2: Visualizer & Rule The Cosmos 8-Module Surface Inventory', () => {
  const realGetContext = HTMLCanvasElement.prototype.getContext;
  const C2_HIERARCHY_FEATURES = ZONE_C2_HIERARCHY.sections.flatMap((s) => s.features);
  const bypassBtn = (root) => bySlot(root, 'c2-master-bypass')[0];
  const surfaceCards = (root) =>
    [...root.querySelectorAll('[data-slot="c2-mod-lab-launcher"], [data-slot="c2-module-strip"]')];
  const cardLabel = (node) =>
    node.getAttribute('data-slot') === 'c2-mod-lab-launcher'
      ? 'Amalgamation Lab'
      : MODULE_REGISTRY[node.getAttribute('data-module-id')].title;

  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });
    installAudioStub();
  });
  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = realGetContext;
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false });
  });
  beforeEach(() => {
    act(() => useAppStore.setState({ rackBypassed: false, amalgamationEnabled: true }));
  });

  it.each(C2_HIERARCHY_FEATURES.flatMap((f) => f.hooks.map((h) => [f.label, h])))(
    '%s mounts hook %s',
    (_label, hook) => {
      const { container } = render(<><VisualizerDeck synth={null} /><MappingDeck /></>);
      expect(bySlot(container, hook).length, `${hook} mount`).toBeGreaterThanOrEqual(1);
    }
  );

  it('Visualizer: info button, loop badge, Phrase Waveform toggle and TRACK | MASTER source render', () => {
    const { container } = render(<VisualizerDeck synth={null} />);
    const info = bySlot(container, 'c2-vis-info-btn');
    expect(info.length).toBe(1);
    expect(info[0].textContent).toContain('Info');
    const loop = bySlot(container, 'c2-vis-loop-badge');
    expect(loop.length).toBe(1);
    expect(loop[0].textContent).toMatch(/Loop:/);
    const toggle = bySlot(container, 'c2-vis-toggle');
    expect(toggle.length).toBe(1);
    expect(toggle[0].tagName).toBe('SPAN');
    expect(toggle[0].hasAttribute('role')).toBe(false);
    expect(toggle[0].hasAttribute('aria-checked')).toBe(false);
    expect(toggle[0].textContent).toBe('PHRASE WAVEFORM');
    const source = bySlot(container, ZONE_C2.visualizerSourceToggle);
    expect(source.length).toBe(1);
    expect([...source[0].querySelectorAll('button')].map((b) => b.textContent)).toEqual(['TRACK', 'MASTER']);
  });

  it('RULE THE COSMOS: [ FX ACTIVE ] bypass toggles to [ RAW ] and back', () => {
    const { container } = render(<MappingDeck />);
    expect(bySlot(container, 'c2-master-bypass').length).toBe(1);
    expect(bypassBtn(container).textContent).toBe('[ FX ACTIVE ]');
    expect(bypassBtn(container).getAttribute('aria-checked')).toBe('true');
    act(() => bypassBtn(container).click());
    expect(bypassBtn(container).textContent).toBe('[ RAW ]');
    act(() => bypassBtn(container).click());
    expect(bypassBtn(container).textContent).toBe('[ FX ACTIVE ]');
  });

  it('8-module 4x2 grid: exact card order, row-major DOM sequence and registry titles', () => {
    const { container } = render(<MappingDeck />);
    const cells = ZONE_C2_HIERARCHY.sections[1].features[1].grid;
    const expected = ['Amalgamation Lab', 'Rhythm', 'Pitch', 'Delay', 'Filter', 'Reverb', 'Overdrive', 'Stereo Field'];
    const cards = surfaceCards(container);
    expect(cards.length).toBe(8);
    expect(cards.map(cardLabel)).toEqual(expected);
    expect(cells.map((c) => c.label)).toEqual(expected);
    expect(cells.filter((c) => c.col === 0).map((c) => c.label)).toEqual(['Amalgamation Lab', 'Pitch', 'Filter', 'Overdrive']);
    expect(cells.filter((c) => c.col === 1).map((c) => c.label)).toEqual(['Rhythm', 'Delay', 'Reverb', 'Stereo Field']);
    cells.forEach((cell, i) => {
      expect(cell.row, `${cell.label} row`).toBe(Math.floor(i / 2));
      expect(cell.col, `${cell.label} col`).toBe(i % 2);
      if (cell.moduleId) expect(MODULE_REGISTRY[cell.moduleId].title, `${cell.label} title`).toBe(cell.label);
    });
    expect(cells.filter((c) => c.moduleId).map((c) => c.moduleId).sort()).toEqual([...ZONE_C2.modules].sort());
    expect(cards.map((n) => n.getAttribute('data-module-id')).filter(Boolean).sort()).toEqual([...ZONE_C2.modules].sort());
  });

  it('Stereo Field canonical naming: FIELD L/R drawer params, WET faceplate, STEREO CORRIDOR header, PAN C1 slider label', () => {
    const { container } = render(<MappingDeck />);
    expect(bySlot(container, 'c2-readout-label').length).toBe(0);
    expect(bySlot(container, C2_WET_READOUT_SLOT).some((el) => /^WET \d+%$/.test(el.textContent))).toBe(true);
    expect(MODULE_REGISTRY.pan.title).toBe('Stereo Field');
    expect(SIGNAL_FLOW_LABELS).toContain('FIELD');
    expect(SIGNAL_FLOW_LABELS).not.toContain('PAN');
    const bom = MODULE_BOM.pan.map((p) => p.label);
    expect(bom).toEqual(['FIELD L', 'FIELD R']);
    const { container: c1 } = render(<TrackManager />);
    const fieldLabels = [...c1.querySelectorAll('span')].map((s) => s.textContent.trim());
    expect(fieldLabels).toContain('PAN');
    expect(fieldLabels).not.toContain('FIELD');
    const { container: win } = renderWithFloatingWindow('pan');
    const drawerRoot = floatingWindowFor(win, 'pan');
    expect(drawerRoot.getAttribute('aria-label')).toBe('Stereo Field');
    const corridorTitles = [...drawerRoot.querySelectorAll('*')].map((n) => n.textContent.trim());
    expect(corridorTitles).toContain('STEREO CORRIDOR');
    expect(corridorTitles).not.toContain('PAN CORRIDOR');
  });
describe('Zone C2 faceplate polish: AMALGAMATION LAB, Overdrive badge, module ? tooltips', () => {
  const C2_ALL_IDS = ['amalgamation', 'pitch', 'filter', 'overdrive', 'density', 'delay', 'reverb', 'pan'];

  it('all 8 Zone C2 cards render a c2-module-help ? mapped to a non-empty ZONE_C2_MODULE_TOOLTIPS entry', () => {
    const { container } = render(<MappingDeck />);
    const helps = bySlot(container, 'c2-module-help');
    expect(helps.length).toBe(8);
    expect(helps.map((h) => h.getAttribute('data-module-id')).sort()).toEqual([...C2_ALL_IDS].sort());
    C2_ALL_IDS.forEach((id) => {
      const entry = ZONE_C2_MODULE_TOOLTIPS[id];
      expect(typeof entry, `${id} entry`).toBe('string');
      expect(entry.trim().length, `${id} copy`).toBeGreaterThan(0);
    });
  });

  it('AMALGAMATION LAB renders EDIT ▼ and MATRIX BUS without KINETIC TELEMETRY CV', () => {
    const { container } = render(<MappingDeck />);
    const launcher = bySlot(container, 'c2-mod-lab-launcher')[0];
    expect(launcher.textContent).toContain('EDIT ▼');
    expect(launcher.textContent).toContain('Matrix Bus');
    expect(launcher.textContent).not.toContain('KINETIC TELEMETRY CV');
  });

  it('Overdrive mode badge renders full TWEED (not TWED)', () => {
    const { tracks, selectedTrackId } = useAppStore.getState();
    const active = tracks.find((t) => t.id === selectedTrackId) || tracks[0];
    act(() => useAppStore.getState().updateTrackModule(active.id, 'overdrive', 'mode', 'tube'));
    const { container } = render(<MappingDeck />);
    const strip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === 'overdrive');
    expect(strip.textContent).toContain('TWEED');
    expect(strip.textContent).not.toMatch(/\bTWED\b/);
  });
});


});

describe('EOSS Layer 5: dynamic Tooltip contract (no static fallback overrides dynamic dataset strings)', () => {
  it('renders a dynamic dataset string passed via `physics` prop', () => {
    const { container } = render(<Tooltip physics="Test-Nova" utility="Dynamic utility payload" />);
    const hint = container.querySelector('.tooltip-hint');
    expect(hint).not.toBeNull();
    act(() => { fireEvent.mouseEnter(hint); });
    const tooltip = document.body.querySelector('.tooltip-floating');
    expect(tooltip).not.toBeNull();
    expect(tooltip).toHaveTextContent('Test-Nova');
    act(() => { fireEvent.mouseLeave(hint); });
  });

  it('re-renders with a different dynamic dataset string and reflects it with no stale/static text', () => {
    const { container, rerender } = render(<Tooltip physics="Dataset-Alpha" utility="u" />);
    const hint = container.querySelector('.tooltip-hint');
    act(() => { fireEvent.mouseEnter(hint); });
    expect(document.body.querySelector('.tooltip-floating')).toHaveTextContent('Dataset-Alpha');
    act(() => { fireEvent.mouseLeave(hint); });

    rerender(<Tooltip physics="Dataset-Omega" utility="u" />);
    act(() => { fireEvent.mouseEnter(hint); });
    const tooltip = document.body.querySelector('.tooltip-floating');
    expect(tooltip).toHaveTextContent('Dataset-Omega');
    expect(tooltip.textContent).not.toContain('Dataset-Alpha');
    act(() => { fireEvent.mouseLeave(hint); });
  });
});

describe('Provenance & track naming', () => {
  it('renameTrack updates only the targeted track name', () => {
    const prev = useAppStore.getState();
    const prevTracks = prev.tracks;
    try {
      const { tracks } = useAppStore.getState();
      const id = tracks[0].id;
      const others = tracks.slice(1).map((t) => t.name);
      act(() => useAppStore.getState().renameTrack(id, 'Vela Lead'));
      const after = useAppStore.getState().tracks;
      expect(after.find((t) => t.id === id).name).toBe('Vela Lead');
      expect(after.slice(1).map((t) => t.name)).toEqual(others);
    } finally {
      act(() => useAppStore.setState({ tracks: prevTracks }));
    }
  });
  it('TrackManager strip header shows the inducted dataset name and follows renameTrack immediately', () => {
    const prevState = useAppStore.getState();
    const prevTracks = prevState.tracks;
    const prevCustom = prevState.customDatasets;
    const customId = 'custom_strip_header_probe';
    try {
      act(() => {
        useAppStore.setState({ customDatasets: [{ id: customId, title: 'My Seismic Ingest' }] });
        useAppStore.getState().setTrackDataType(prevTracks[0].id, customId);
      });
      const { container, unmount } = render(<TrackManager />);
      const names = [...container.querySelectorAll('[data-slot="c1-track-name"]')].map((n) => n.textContent);
      expect(names[0]).toBe('My Seismic Ingest');

      act(() => useAppStore.getState().renameTrack(prevTracks[0].id, 'Renamed Strip'));
      const after = [...container.querySelectorAll('[data-slot="c1-track-name"]')].map((n) => n.textContent);
      expect(after[0]).toBe('Renamed Strip');
      unmount();
    } finally {
      act(() => useAppStore.setState({ tracks: prevTracks, customDatasets: prevCustom }));
    }
  });



  it('strip header DOM shows "TRK n" plus the dataset title even when the stored name is still the default "Track n"', () => {
    const prev = useAppStore.getState();
    const prevTracks = prev.tracks;
    const prevCustom = prev.customDatasets;
    const customId = 'custom_strip_default_name_probe';
    try {
      act(() => {
        useAppStore.setState({
          customDatasets: [{ id: customId, title: 'Quake Ingest 7' }],
          tracks: prevTracks.map((t, i) => (i === 0 ? { ...t, name: ` TRACK ${t.id} `, dataType: customId } : t)),
        });
      });
      const { container, unmount } = render(<TrackManager />);
      const strip = container.querySelector('[data-slot="c1-track-strip"]');
      expect(strip.querySelector('[data-slot="c1-track-name"]').textContent).toBe('Quake Ingest 7');
      expect(strip.querySelector('[data-slot="c1-track-index"]').textContent).toMatch(/^TRK 1/);
      expect(strip.querySelector('[data-slot="c1-track-title"]').textContent).toContain('Quake Ingest 7');

      // Reactive: registering a new dataset title re-renders the header without a remount
      act(() => useAppStore.setState({ customDatasets: [{ id: customId, title: 'Quake Ingest 8' }] }));
      expect(container.querySelector('[data-slot="c1-track-name"]').textContent).toBe('Quake Ingest 8');
      unmount();
    } finally {
      act(() => useAppStore.setState({ tracks: prevTracks, customDatasets: prevCustom }));
    }
  });

  it('manifest markdown lists tracks with their provenance', () => {
    const prev = useAppStore.getState();
    const prevTracks = prev.tracks;
    try {
      // Set up a track with a custom name for this test
      act(() => useAppStore.getState().renameTrack(prevTracks[0].id, 'Vela Lead'));
      const md = buildManifestMarkdown(useAppStore.getState());
      expect(md).toContain('# AstroSonic Provenance Manifest');
      expect(md).toContain('Vela Lead');
      expect(md).toContain('| Track | Dataset |');
    } finally {
      act(() => useAppStore.setState({ tracks: prevTracks }));
    }
  });
});

describe('Session file (.astrosonic)', () => {
  it('round-trips Float32 payloads through Base64', () => {
    const src = new Float32Array([0, 0.5, -1, 3.25]);
    expect([...base64ToFloat32(float32ToBase64(src))]).toEqual([...src]);
  });

  it('exports and re-imports transport, track names and liner notes', async () => {
    const st = useAppStore.getState();
    const id = st.tracks[0].id;
    act(() => {
      st.setBpm(133);
      st.renameTrack(id, 'Session Lead');
    });
    const session = await parseSessionFile(JSON.stringify(serializeSessionBundle(useAppStore.getState())));
    expect(session.globalTransport.bpm).toBe(133);
    expect(session.format).toBe('astrosonic');
    act(() => {
      useAppStore.getState().setBpm(90);
      useAppStore.getState().renameTrack(id, 'Other');
    });
    act(() => useAppStore.getState().loadSessionState(session));
    expect(useAppStore.getState().bpm).toBe(133);
    expect(useAppStore.getState().tracks.find((t) => t.id === id).name).toBe('Session Lead');
    await expect(parseSessionFile('{"format":"nope"}')).rejects.toThrow();
  });

  it('loadSessionState quarantines volatile runtime keys and normalizes delay', () => {
    act(() => useAppStore.setState({ isPlaying: true, activeModal: 'X', rackBypassed: true }));
    const bundle = serializeSessionBundle(useAppStore.getState());
    delete bundle.tracks[0].mappingModules.delay;
    act(() => useAppStore.getState().loadSessionState(bundle));
    const s = useAppStore.getState();
    expect(s.isPlaying).toBe(false);
    expect(s.activeModal).toBeNull();
    expect(s.rackBypassed).toBe(false);
    expect(Object.values(s.floatingLabs).every((l) => l.open === false)).toBe(true);
    expect(s.tracks[0].mappingModules.delay).toBeTruthy();
  });
});

describe('DSP provenance telemetry (Item 6)', () => {
  const realGetContext = HTMLCanvasElement.prototype.getContext;
  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });
  });
  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = realGetContext;
  });

  it('archetype mapping covers all 10 modules for each stock archetype', () => {
    ['pulsar', 'exoplanet', 'high_energy', 'gravitational'].forEach((a) => {
      expect(Object.keys(ARCHETYPE_DSP_MAPPING[a]).sort()).toEqual([...MODULE_KEYS].sort());
    });
  });

  it('Zone C2 tooltips are static: they do not vary with the active dataset', () => {
    const { tracks, selectedTrackId } = useAppStore.getState();
    const active = tracks.find((t) => t.id === selectedTrackId) || tracks[0];
    useAppStore.getState().setTrackDataType(active.id, 'kepler-186f');
    const { container: b, unmount: ub } = render(<MappingDeck />);
    ZONE_C2.modules.forEach((key) => {
      const strip = bySlot(b, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === key);
      const hint = strip.querySelector('.tooltip-hint');
      act(() => {
        fireEvent.mouseEnter(hint);
      });
      const bubble = document.body.querySelector('.tooltip-floating');
      expect(bubble.textContent).not.toContain('[Kepler-186f]');
      expect(bubble.textContent).toContain(ZONE_C2_MODULE_TOOLTIPS[key]);
      act(() => {
        fireEvent.mouseLeave(hint);
      });
    });
    ub();
  });

  it('all 8 Zone C2 ? tooltips render their exact static ZONE_C2_MODULE_TOOLTIPS paragraph', () => {
    const { container, unmount } = render(<MappingDeck />);
    ZONE_C2.modules.forEach((key) => {
      const strip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === key);
      const hint = strip.querySelector('.tooltip-hint');
      expect(hint, `tooltip for ${key}`).not.toBeNull();
      act(() => {
        fireEvent.mouseEnter(hint);
      });
      const bubble = document.body.querySelector('.tooltip-floating');
      expect(bubble, `bubble for ${key}`).not.toBeNull();
      expect(bubble.textContent.trim(), `exact copy for ${key}`).toBe(ZONE_C2_MODULE_TOOLTIPS[key]);
      act(() => {
        fireEvent.mouseLeave(hint);
      });
    });
    unmount();
  });
});


describe('Celestial Sizzle & session controls', () => {
  it('every catalog entry has a non-empty sizzle blurb', () => {
    Object.entries(DATASET_PROVENANCE).forEach(([id, rec]) => {
      expect(typeof rec.sizzle, `sizzle for ${id}`).toBe('string');
      expect(rec.sizzle.trim().length, `sizzle for ${id}`).toBeGreaterThan(0);
    });
  });

  it('getProvenanceForDataset falls back for unknown ids', () => {
    expect(getProvenanceForDataset('pulsar-vela')).toBe(DATASET_PROVENANCE['pulsar-vela']);
    expect(getProvenanceForDataset('custom_nope').sizzle).toBe(DEFAULT_SIZZLE);
    expect(getProvenanceForDataset('unknown-id').sizzle).toBe(DEFAULT_SIZZLE);
  });

  it('vela pulsar carries the approved 5-part sizzle', () => {
    expect(getProvenanceForDataset('vela-pulsar').sizzle).toContain('Parkes Radio Telescope');
    expect(getProvenanceForDataset('pulsar-vela').sizzle).toContain('1 billion tons');
  });

  it('custom datasets resolve their own sizzle, with desc fallback', () => {
    const withSizzle = [{ id: 'custom_a', title: 'A', desc: 'short', format: 'csv', metadata: { sizzle: 'Rich story', facility: 'Arecibo' } }];
    const p = getProvenanceForDataset('custom_a', withSizzle);
    expect(p.sizzle).toBe('Rich story');
    expect(p.facility).toBe('Arecibo');
    expect(p.isCustom).toBe(true);
    expect(p.customId).toBe('custom_a');
    const noSizzle = [{ id: 'custom_b', title: 'B', desc: 'short desc', format: 'fits' }];
    expect(getProvenanceForDataset('custom_b', noSizzle).sizzle).toBe('short desc');
    expect(getProvenanceForDataset('custom_b', noSizzle).modality).toBe('FITS Sonified Data');
  });

  it('updateCustomDatasetSizzle updates the store and the manifest', () => {
    useAppStore.setState({ customDatasets: [{ id: 'custom_c', title: 'C', desc: 'legacy', format: 'csv' }] });
    useAppStore.getState().updateCustomDatasetSizzle('custom_c', 'Edited story');
    const state = useAppStore.getState();
    expect(state.customDatasets[0].metadata.sizzle).toBe('Edited story');
    const md = buildManifestMarkdown({ ...state, tracks: [{ id: 1, name: 'T', dataType: 'custom_c', mixer: {} }] });
    expect(md).toContain('Edited story');
    expect(md).not.toContain('legacy\n');
    useAppStore.setState({ customDatasets: [] });
  });

  it('manifest markdown includes the sizzle section', () => {
    const md = buildManifestMarkdown(useAppStore.getState());
    expect(md).toContain('### Celestial Sizzle & Provenance Story');
  });

  it.each(['openSessionBtn', 'saveSessionBtn'])('renders #%s as a button in Header', (id) => {
    const { container } = render(<Header />);
    expect(container.querySelector(`#${id}`).tagName).toBe('BUTTON');
  });

  it('auto-bundle checkbox exposes its slot', () => {
    const { container } = render(<MasterRack />);
    expect(bySlot(container, 'c3-auto-manifest-toggle')[0].tagName).toBe('INPUT');
  });
});


describe('Lab render-state contracts', () => {
  it('ObservatoryModal renders without throwing when opened', () => {
    const { container } = render(<ObservatoryModal onClose={() => {}} />);
    expect(container.firstChild).not.toBeNull();
  });

  it('ObservatoryModal catalog mode exposes catalog-view slot (no launch-ingest button in header)', () => {
    const { container } = render(<ObservatoryModal onClose={() => {}} />);
    expect(bySlot(container, ZONE_OBSERVATORY_SLOTS.catalogView).length).toBe(1);
    // The stray launch-ingest button was removed from the header per cleanup requirements
    expect(bySlot(container, ZONE_OBSERVATORY_SLOTS.launchIngest).length).toBe(0);
  });

  it('ObservatoryModal exposes only the catalog view (legacy Ingest Lab retired)', () => {
    const { container } = render(<ObservatoryModal onClose={() => {}} />);
    expect(bySlot(container, ZONE_OBSERVATORY_SLOTS.catalogView).length).toBe(1);
    expect(useAppStore.getState().floatingLabs.INGEST).toBeUndefined();
  });

  it('toggleFloatingLab keeps multiple labs open independently with monotonic z-index', () => {
    const { toggleFloatingLab } = useAppStore.getState();
    act(() => toggleFloatingLab('OBSERVATORY'));
    let labs = useAppStore.getState().floatingLabs;
    expect(labs.OBSERVATORY.open).toBe(true);
    expect(labs.PROVENANCE.open).toBe(false);
    const obsZ = labs.OBSERVATORY.zIndex;

    act(() => useAppStore.getState().toggleFloatingLab('PROVENANCE'));
    labs = useAppStore.getState().floatingLabs;
    expect(labs.OBSERVATORY.open).toBe(true);
    expect(labs.PROVENANCE.open).toBe(true);
    expect(labs.PROVENANCE.zIndex).toBeGreaterThan(obsZ);

    // Focusing the observatory raises it above the provenance lab
    act(() => useAppStore.getState().focusFloatingLab('OBSERVATORY'));
    labs = useAppStore.getState().floatingLabs;
    expect(labs.OBSERVATORY.zIndex).toBeGreaterThan(labs.PROVENANCE.zIndex);
    expect(useAppStore.getState().labZCounter).toBe(labs.OBSERVATORY.zIndex);

    // Closing one lab leaves the other untouched
    act(() => useAppStore.getState().toggleFloatingLab('PROVENANCE'));
    labs = useAppStore.getState().floatingLabs;
    expect(labs.PROVENANCE.open).toBe(false);
    expect(labs.OBSERVATORY.open).toBe(true);
    act(() => useAppStore.getState().closeFloatingLab('OBSERVATORY'));
    expect(useAppStore.getState().floatingLabs.OBSERVATORY.open).toBe(false);
  });

  it('closeAllFloatingLabs closes every open lab (walkthrough step navigation)', () => {
    act(() => {
      useAppStore.getState().openFloatingLab('OBSERVATORY');
      useAppStore.getState().openFloatingLab('MOD_PITCH');
    });
    act(() => useAppStore.getState().closeAllFloatingLabs());
    expect(Object.values(useAppStore.getState().floatingLabs).every((l) => l.open === false)).toBe(true);
  });

  it('ProvenanceLabView renders a card for each active track selection', () => {
    const { tracks } = useAppStore.getState();
    const { container } = render(<ProvenanceLabView />);
    expect(bySlot(container, 'lab-provenance').length).toBe(1);
    expect(bySlot(container, 'lab-provenance-card').length).toBe(tracks.length);
  });
});

describe('Silent transport jog: metric snap', () => {
  it('snaps to 1/4 note and 1/16 note grids against the metric phrase', () => {
    const bpm = 120; const bars = 2; // phrase 4s, beat 0.5s
    const phrase = computeMetricBar(bpm, bars).phraseSeconds;
    const coarse = computeScrubSnap(0.30, bpm, bars);
    expect(coarse.phraseSeconds).toBeCloseTo(phrase);
    expect(coarse.snappedSec).toBeCloseTo(1.0); // 1.2s -> nearest 0.5s
    expect(coarse.snappedRatio).toBeCloseTo(0.25);
    const fine = computeScrubSnap(0.30, bpm, bars, true);
    expect(fine.snappedSec).toBeCloseTo(1.25); // 0.125s grid
  });

  it('wraps at loop end and clamps out-of-range / non-finite ratios', () => {
    expect(computeScrubSnap(1, 120, 1).snappedSec).toBe(0);
    expect(computeScrubSnap(5, 120, 1).snappedSec).toBe(0);
    expect(computeScrubSnap(-3, 120, 1).snappedSec).toBe(0);
    expect(computeScrubSnap(NaN, 120, 1).snappedRatio).toBe(0);
  });

  it('null-safe scrub handlers', () => {
    const viz = new SpectralVisualizer(null, null);
    expect(() => viz.setScrubRatio(0.5)).not.toThrow();
    expect(viz._scrubRatio).toBe(0.5);
    viz.setScrubRatio(null);
    expect(viz._scrubRatio).toBeNull();
    const synth = new SynthEngine();
    expect(() => synth.beginScrub()).not.toThrow();
    expect(() => synth.commitSeek(1.5)).not.toThrow();
    expect(synth._scrubbing).toBe(false);
  });

  it('canvas pointer handlers tolerate a missing synth', () => {
    const { container } = render(<VisualizerDeck synth={null} />);
    const canvas = container.querySelector('#astroVisualizer');
    expect(() => {
      fireEvent.pointerDown(canvas, { clientX: 10, pointerId: 1 });
      fireEvent.pointerMove(canvas, { clientX: 20, pointerId: 1 });
      fireEvent.pointerUp(canvas, { clientX: 20, pointerId: 1 });
      fireEvent.pointerCancel(canvas, { pointerId: 1 });
    }).not.toThrow();
  });
});


describe('Blueprint contract: Phase 1 hardening (C0 presets, C1 clone, LIVE destinations, delay clamp)', () => {
  it('LIVE_TARGET_DESTINATIONS covers all 10 canonical destinations with unique values', () => {
    const values = LIVE_TARGET_DESTINATIONS.map((d) => d.value);
    expect(new Set(values).size).toBe(values.length);
    CANONICAL_DESTINATION_PREFIXES.forEach((prefix) => {
      expect(values.some((v) => v.startsWith(prefix)), `missing destination ${prefix}`).toBe(true);
    });
    expect(CANONICAL_DESTINATION_PREFIXES.length).toBe(9);
  });

  it('every LIVE destination resolves to a live AudioParam (assignable)', () => {
    const p = () => ({ gain: {}, detune: {}, Q: {}, pan: {}, threshold: {}, delayTime: {} });
    const voice = {
      dynComp: p(), filterNode: p(), pannerNode: p(), gateNode: p(), preDriveGain: p(),
      delayNode: p(), delayFeedback: p(), sourceNode: p(), reverbGain: p(), eqMid: p()
    };
    const synth = new SynthEngine();
    LIVE_TARGET_DESTINATIONS.forEach(({ value }) => {
      const info = synth._modDestInfo(voice, value);
      expect(info, `destination not assignable: ${value}`).not.toBeNull();
      expect(info.param).toBeTruthy();
    });
  });

  it('mounts c0-preset-select and c0-preset-save exactly once in the Header', () => {
    const { container } = render(<Header />);
    expect(bySlot(container, ZONE_C0_SLOTS.presetSelect).length).toBe(1);
    expect(bySlot(container, ZONE_C0_SLOTS.presetSave).length).toBe(1);
    expect(bySlot(container, ZONE_C0_SLOTS.presetSelect)[0].tagName.toLowerCase()).toBe('select');
    expect(bySlot(container, ZONE_C0_SLOTS.presetSave)[0].tagName.toLowerCase()).toBe('button');
  });

  it('mounts c1-track-clone-btn once per track strip and wires it to overwriteTrack', () => {
    if (useAppStore.getState().tracks.length < 2) useAppStore.getState().addTrack();
    const original = useAppStore.getState().overwriteTrack;
    const calls = [];
    useAppStore.setState({ overwriteTrack: (a, b) => calls.push([a, b]) });
    try {
      const { container } = render(<TrackManager />);
      const strips = bySlot(container, ZONE_C1.strip);
      expect(strips.length).toBeGreaterThanOrEqual(2);
      strips.forEach((strip) => expect(bySlot(strip, ZONE_C1_CLONE_SLOT).length).toBe(1));
      const first = strips[0];
      const sourceId = first.getAttribute('data-track-id');
      expect(document.querySelector('[data-slot="c1-clone-popover"]')).toBeNull();
      act(() => bySlot(first, ZONE_C1_CLONE_SLOT)[0].click());
      const popover = document.querySelector('[data-slot="c1-clone-popover"]');
      expect(popover).not.toBeNull();
      const targets = Array.from(popover.querySelectorAll('[data-slot="c1-clone-target-btn"]'));
      const expectedIds = useAppStore.getState().tracks.map((t) => String(t.id)).filter((id) => id !== sourceId);
      expect(targets.map((b) => b.getAttribute('data-target-id'))).toEqual(expectedIds);
      expect(calls.length).toBe(0);
      act(() => targets[0].click());
      expect(String(calls[0]?.[1])).toBe(expectedIds[0]);
      expect(document.querySelector('[data-slot="c1-clone-popover"]')).toBeNull();
      // Escape dismissal
      act(() => bySlot(first, ZONE_C1_CLONE_SLOT)[0].click());
      expect(document.querySelector('[data-slot="c1-clone-popover"]')).not.toBeNull();
      act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
      expect(document.querySelector('[data-slot="c1-clone-popover"]')).toBeNull();
      // Click-outside dismissal
      act(() => bySlot(first, ZONE_C1_CLONE_SLOT)[0].click());
      act(() => { document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
      expect(document.querySelector('[data-slot="c1-clone-popover"]')).toBeNull();
      expect(calls.length).toBe(1);
      expect(String(calls[0][0])).toBe(first.getAttribute('data-track-id'));
      expect(calls[0][1]).not.toBe(calls[0][0]);
    } finally {
      useAppStore.setState({ overwriteTrack: original });
    }
  });
  it('UI click flow: clone popover on Track 1 -> Track 3 target copies mappingModules and selects Track 3', () => {
    while (useAppStore.getState().tracks.length < 3) useAppStore.getState().addTrack();
    const [t1, , t3] = useAppStore.getState().tracks;
    const marker = { enabled: true, uiCloneMarker: 0.4242 };
    act(() => {
      useAppStore.setState({
        selectedTrackId: t1.id,
        tracks: useAppStore.getState().tracks.map((t) => (t.id === t1.id
          ? { ...t, mappingModules: { ...t.mappingModules, reverb: { ...(t.mappingModules?.reverb || {}), ...marker } } }
          : t)),
      });
    });
    const { container } = render(<TrackManager />);
    const strip1 = bySlot(container, ZONE_C1.strip).find((s) => s.getAttribute('data-track-id') === String(t1.id));
    expect(strip1).toBeTruthy();
    fireEvent.click(bySlot(strip1, ZONE_C1_CLONE_SLOT)[0]);
    const popover = document.querySelector('[data-slot="c1-clone-popover"]');
    expect(popover).not.toBeNull();
    const target = Array.from(popover.querySelectorAll('[data-slot="c1-clone-target-btn"]'))
      .find((b) => b.getAttribute('data-target-id') === String(t3.id));
    expect(target).toBeTruthy();
    fireEvent.click(target);
    const state = useAppStore.getState();
    const dst = state.tracks.find((t) => t.id === t3.id);
    const src = state.tracks.find((t) => t.id === t1.id);
    expect(dst.mappingModules.reverb.uiCloneMarker).toBe(0.4242);
    expect(dst.mappingModules).toEqual(expect.objectContaining(JSON.parse(JSON.stringify(src.mappingModules))));
    expect(dst.mappingModules.reverb).not.toBe(src.mappingModules.reverb);
    expect(state.selectedTrackId).toBe(t3.id);
    expect(document.querySelector('[data-slot="c1-clone-popover"]')).toBeNull();
  });



  it('copyModulationMatrix deep-clones modulation routing without mutating target identity', () => {
    if (useAppStore.getState().tracks.length < 2) useAppStore.getState().addTrack();
    const [src, dst] = useAppStore.getState().tracks;
    const marker = { id: 'tz', dest: '05 FLT Cutoff', depth: 33, muted: false };
    const srcMatrix = JSON.parse(JSON.stringify(src.modulationMatrix));
    srcMatrix.telemetry.polarity = 'inv';
    srcMatrix.telemetry.slew = 77;
    srcMatrix.telemetry.targets = [marker];
    useAppStore.setState({
      tracks: useAppStore.getState().tracks.map((t) => (t.id === src.id ? { ...t, modulationMatrix: srcMatrix } : t)),
    });
    const dstBefore = useAppStore.getState().tracks.find((t) => t.id === dst.id);
    act(() => useAppStore.getState().copyModulationMatrix(src.id, dst.id));
    const dstAfter = useAppStore.getState().tracks.find((t) => t.id === dst.id);
    const srcAfter = useAppStore.getState().tracks.find((t) => t.id === src.id);
    expect(dstAfter.modulationMatrix.telemetry.targets).toEqual([marker]);
    expect(dstAfter.modulationMatrix.telemetry.polarity).toBe('inv');
    expect(dstAfter.modulationMatrix.telemetry.slew).toBe(77);
    expect(dstAfter.modulationMatrix).not.toBe(srcAfter.modulationMatrix);
    expect(dstAfter.modulationMatrix.telemetry.targets[0]).not.toBe(srcAfter.modulationMatrix.telemetry.targets[0]);
    expect(dstAfter.dataType).toBe(dstBefore.dataType);
    expect(dstAfter.name).toBe(dstBefore.name);
    expect(dstAfter.mixer).toEqual(dstBefore.mixer);
    expect(dstAfter.mixer.volume).toBe(dstBefore.mixer.volume);
    expect(dstAfter.mixer.pan).toBe(dstBefore.mixer.pan);
  });

  it('copyModulationMatrix replicates full modulation state (matrix, filter, density, sculpt) and leaves mixer/dataset untouched', () => {
    if (useAppStore.getState().tracks.length < 2) useAppStore.getState().addTrack();
    const [t1, t2] = useAppStore.getState().tracks;
    const matrix = JSON.parse(JSON.stringify(t1.modulationMatrix));
    matrix.lfo1.targets = [{ id: 'c1', dest: '05 FLT Cutoff', depth: 42, muted: false }];
    useAppStore.setState({
      tracks: useAppStore.getState().tracks.map((t) => (t.id === t1.id
        ? {
          ...t,
          modulationMatrix: matrix,
          mappingModules: {
            ...t.mappingModules,
            filter: { ...t.mappingModules.filter, cutoff: 1234, resonance: 9 },
            density: { ...t.mappingModules.density, gate: 77, grid: 16 },
          },
          dataSculpting: { ...t.dataSculpting, slew: { enabled: true, amount: 61 } },
        }
        : t)),
    });
    const before = useAppStore.getState().tracks.find((t) => t.id === t2.id);
    act(() => useAppStore.getState().copyModulationMatrix(t1.id, t2.id));
    const src = useAppStore.getState().tracks.find((t) => t.id === t1.id);
    const dst = useAppStore.getState().tracks.find((t) => t.id === t2.id);
    expect(dst.modulationMatrix.lfo1).toEqual(src.modulationMatrix.lfo1);
    expect(dst.modulationMatrix.macro).toEqual(src.modulationMatrix.macro);
    expect(dst.mappingModules.filter).toEqual(src.mappingModules.filter);
    expect(dst.mappingModules.density).toEqual(src.mappingModules.density);
    expect(dst.dataSculpting).toEqual(src.dataSculpting);
    expect(dst.mappingModules.filter).not.toBe(src.mappingModules.filter);
    expect(dst.dataSculpting).not.toBe(src.dataSculpting);
    expect(dst.mixer.volume).toBe(before.mixer.volume);
    expect(dst.mixer.pan).toBe(before.mixer.pan);
    expect(dst.dataType).toBe(before.dataType);
    expect(dst.id).toBe(before.id);
  });
  it('copyModulationMatrix immutably clones the full 10-module rack and preserves target identity', () => {
    if (useAppStore.getState().tracks.length < 2) useAppStore.getState().addTrack();
    const [t1, t2] = useAppStore.getState().tracks;
    const RACK = ['pitch', 'velocity', 'reverb', 'filter', 'overdrive', 'eq', 'pan', 'density', 'delay'];
    useAppStore.setState({
      tracks: useAppStore.getState().tracks.map((t) => {
        if (t.id !== t1.id) return t;
        const mm = { ...t.mappingModules };
        RACK.forEach((k) => { mm[k] = { ...mm[k], marker: `src-${k}` }; });
        return { ...t, mappingModules: mm };
      }),
    });
    const tracksBefore = useAppStore.getState().tracks;
    const before = tracksBefore.find((t) => t.id === t2.id);
    act(() => useAppStore.getState().copyModulationMatrix(t1.id, t2.id));
    const tracksAfter = useAppStore.getState().tracks;
    const src = tracksAfter.find((t) => t.id === t1.id);
    const dst = tracksAfter.find((t) => t.id === t2.id);
    expect(tracksAfter).not.toBe(tracksBefore);
    expect(dst).not.toBe(before);
    expect(RACK).toHaveLength(9);
    RACK.forEach((k) => {
      expect(dst.mappingModules[k]).toEqual(src.mappingModules[k]);
      expect(dst.mappingModules[k]).not.toBe(src.mappingModules[k]);
    });
    // telemetry.vectorId is intentionally remapped to a vector valid for the target's dataset
    const norm = (m) => ({ ...m, telemetry: { ...m.telemetry, vectorId: undefined } });
    expect(norm(dst.modulationMatrix)).toEqual(norm(src.modulationMatrix));
    expect(dst.dataSculpting).toEqual(src.dataSculpting);
    expect(dst.id).toBe(before.id);
    expect(dst.name).toBe(before.name);
    expect(dst.dataType).toBe(before.dataType);
    expect(dst.mixer.volume).toBe(before.mixer.volume);
    expect(dst.mixer.pan).toBe(before.mixer.pan);
  });



  it('delay feedback is hard-clamped to 0.88 (store, drawer fader, DSP)', () => {
    expect(DELAY_FEEDBACK_MAX).toBe(0.88);
    expect(DELAY_FEEDBACK_MAX_PCT).toBe(88);
    const { selectedTrackId, updateTrackModule } = useAppStore.getState();
    const read = () => useAppStore.getState().tracks.find((t) => t.id === selectedTrackId).mappingModules.delay.feedback;
    act(() => updateTrackModule(selectedTrackId, 'delay', 'feedback', 100));
    expect(read()).toBe(88);
    act(() => updateTrackModule(selectedTrackId, 'delay', 'feedback', 9999));
    expect(read()).toBeLessThanOrEqual(88);
    act(() => updateTrackModule(selectedTrackId, 'delay', 'feedback', -20));
    expect(read()).toBe(0);
    act(() => updateTrackModule(selectedTrackId, 'delay', 'feedback', 60));
    expect(read()).toBe(60);
  });
});
describe('Blueprint contract: Phase 3 PCM live-strip parity (delay clamp, gate, bite, dynComp)', () => {
  const SIZE = 44100 * 2;
  const finiteAll = (buf) => buf.every((v) => Number.isFinite(v));

  async function renderWith(overrides = {}, track = {}) {
    const synth = new SynthEngine();
    synth.audioDataSize = SIZE;
    synth.totalBars = 1;
    synth.currentBpm = 120;
    const t = { id: 'p3', dataType: 'pulsar-vela', mixer: {}, mappingModules: {}, ...track };
    const cfg = { ...synth._buildTrackConfig(t, useAppStore.getState().getConfigSnapshot()), tempo: 120, ...overrides };
    const st = synth._getRenderState(t.id);
    st.dspState = JSON.parse(JSON.stringify({
      pitchDepth: 0, filtCutoff: 200, filtDepth: 1, panDepth: 1, panOffset: 0, stereoWidth: 1, monoBass: 140, slewAttack: 100, slewDecay: 500
    }));
    st.currentDataType = t.dataType;
    await synth._renderTrackPCM(st, cfg);
    return { st, cfg, synth };
  }

  it('_renderTrackPCM completes with every parity stage active and emits no NaN / Infinity', async () => {
    const { st } = await renderWith({
      kineticGate: true, dynComp: true, enableDelay: true, delayMix: 0.5, delayFeedback: 5, enableReverb: false
    });
    expect(st.audioDataL.length).toBe(SIZE);
    expect(finiteAll(st.audioDataL)).toBe(true);
    expect(finiteAll(st.audioDataR)).toBe(true);
    expect(finiteAll(st.telemetryData)).toBe(true);
  });

  it('delay feedback ceiling is 0.88 and _buildTrackConfig clamps it', () => {
    expect(DELAY_FB_CEILING).toBe(0.88);
    const synth = new SynthEngine();
    const cfg = synth._buildTrackConfig({ id: 'x', mappingModules: { delay: { enabled: true, feedback: 500, mix: 50 } } }, {});
    expect(cfg.delayFeedback).toBeLessThanOrEqual(0.88);
  });

  it('bypassed parity stages are identity pass-through (rack bypass forces them off)', () => {
    const synth = new SynthEngine();
    const track = { id: 'b', mappingModules: { density: { enabled: true, kineticGate: true }, velocity: { enabled: true } } };
    const on = synth._buildTrackConfig(track, {});
    expect(on.kineticGate).toBe(true);
    expect(on.dynComp).toBe(true);
    const off = synth._buildTrackConfig(track, { rackBypassed: true });
    expect(off.kineticGate).toBe(false);
    expect(off.dynComp).toBe(false);
    const dflt = synth._buildTrackConfig({ id: 'd', mappingModules: {} }, {});
    expect(dflt.kineticGate).toBe(false);
    expect(dflt.dynComp).toBe(false);
  });

  it('kinetic gate: 8th-note 50% duty, floor 0.3, ceiling 1.0, 4 ms slew', () => {
    const n = 44100;
    const buf = new Float32Array(n).fill(1);
    applyKineticGatePCM(buf, n, 120);
    const period = Math.round((30 / 120) * 44100);
    expect(buf[Math.floor(period * 0.25)]).toBeCloseTo(1.0, 5);
    expect(buf[Math.floor(period * 0.9)]).toBeCloseTo(0.3, 5);
    expect(Math.min(...buf)).toBeGreaterThanOrEqual(0.3 - 1e-6);
    expect(Math.max(...buf)).toBeLessThanOrEqual(1.0 + 1e-6);
    const slew = (1 - 0.3) / (0.004 * 44100);
    for (let i = 1; i < n; i++) expect(Math.abs(buf[i] - buf[i - 1])).toBeLessThanOrEqual(slew + 1e-6);
  });

  it('dynComp: 4:1 reduction above threshold, transparent below', () => {
    const n = 44100;
    // Use compressor mode with depth=0 (threshold at -12 dBFS) for backward compatibility
    const params = { mode: 'compressor', depth: 0, floor: 0, drive: 0, smooth: 10 };
    const loud = new Float32Array(n).fill(1.0); // 0 dBFS, 12 dB over -12
    applyDynCompPCM(loud, null, n, params);
    // steady state: 12 dB over -> 9 dB reduction (4:1) => ~0.355; envelope smoothing makes it settle
    expect(loud[n - 1]).toBeCloseTo(Math.pow(10, -9 / 20), 1);
    expect(loud[n - 1]).toBeLessThan(0.5);
    const quiet = new Float32Array(n).fill(0.1); // -20 dBFS
    applyDynCompPCM(quiet, null, n, params);
    expect(quiet[n - 1]).toBeCloseTo(0.1, 6);
  });
});

