import React from 'react';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { render, act, fireEvent } from '@testing-library/react';
import { Header } from '../components/Header/Header.jsx';
import TrackManager from '../components/TrackManager.jsx';
import { ModulationLabView } from '../components/Modal/ModulationLabView.jsx';
import { VisualizerDeck } from '../components/Deck/VisualizerDeck.jsx';
import { MappingDeck } from '../components/Deck/MappingDeck.jsx';
import { MasterRack } from '../components/Rack/MasterRack.jsx';
import { useAppStore, computeScrubSnap, computeMetricBar } from '../store/useAppStore.js';
import { SynthEngine } from '../dsp/synth-engine.js';
import { SpectralVisualizer } from '../ui/spectral-visualizer.js';
import { buildManifestMarkdown } from '../export/manifest-export.js';
import { ObservatoryModal } from '../components/Modal/ObservatoryModal.jsx';
import { ProvenanceLabView } from '../components/Lab/ProvenanceLabView.jsx';

import { serializeSessionBundle, parseSessionFile, float32ToBase64, base64ToFloat32 } from '../export/session-file.js';
import { DATASET_PROVENANCE, getProvenanceForDataset, DEFAULT_SIZZLE } from '../constants/datasetProvenance.js';
import { MODULE_REGISTRY, SIGNAL_FLOW_NODES } from '../constants/moduleRegistry.js';
import {
  HEADER_ELEMENTS,
  MODULE_KEYS,
  SIGNAL_FLOW_LABELS,
  ZONE_C1,
  ZONE_C2,
  ZONE_C3,
  C2_FACEPLATE_SCHEMA,
  MODULE_BOM,
  getModulePhysicsNarrative,
  ARCHETYPE_DSP_MAPPING
} from '../constants/blueprintManifest.js';

const bySlot = (root, slot) => [...root.querySelectorAll(`[data-slot="${slot}"]`)];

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
    expect(faceplate[0].textContent).toContain('ACTIVE');
    const led = faceplate[0].querySelector('[data-slot="amalg-lab-power"]');
    expect(led).toBeTruthy();
    act(() => led.click());
    expect(useAppStore.getState().amalgamationEnabled).toBe(false);
    expect(faceplate[0].textContent).toContain('BYPASS');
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
  });
  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = realGetContext;
  });

  const tier2Labels = (container, key) => {
    const strip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === key);
    expect(strip, `missing strip ${key}`).toBeDefined();
    return bySlot(strip, 'c2-readout-label').map((n) => n.textContent);
  };

  it('schema covers exactly the canonical modules', () => {
    expect(Object.keys(C2_FACEPLATE_SCHEMA)).toEqual([...MODULE_KEYS]);
  });

  it.each(Object.entries(C2_FACEPLATE_SCHEMA).map(([k, v]) => [k, v]))(
    '%s renders its canonical Tier 2 labels in order',
    (key, labels) => {
      const { container } = render(<MappingDeck />);
      expect(tier2Labels(container, key), `${key} Tier 2 labels`).toEqual([...labels]);
    }
  );

  it.each(Object.entries(C2_FACEPLATE_SCHEMA).map(([k, v]) => [k, v]))(
    '%s Tier 2 labels are uppercase, trimmed and non-empty',
    (key, labels) => {
      const { container } = render(<MappingDeck />);
      tier2Labels(container, key).forEach((text) => {
        expect(text.length, `${key} empty label`).toBeGreaterThan(0);
        expect(text, `${key} misformatted "${text}"`).toBe(text.trim().toUpperCase());
      });
      expect(labels.length).toBeGreaterThan(0);
    }
  );

  it.each(Object.entries(C2_FACEPLATE_SCHEMA).map(([k, v]) => [k, v]))(
    '%s renders every MODULE_BOM parameter name with zero missing',
    (key, labels) => {
      const { container } = render(<MappingDeck />);
      const rendered = tier2Labels(container, key);
      const missing = [...labels].filter((l) => !rendered.includes(l));
      expect(missing, `${key} missing labels`).toEqual([]);
    }
  );

  it.each(Object.entries(C2_FACEPLATE_SCHEMA).map(([k, v]) => [k, v]))(
    '%s Tier 2 labels bind var(--text-muted), stay visible, and readout opacity >= 0.75 when disabled',
    (key) => {
      const { container } = render(<MappingDeck />);
      const strip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === key);
      const labelEls = bySlot(strip, 'c2-readout-label');
      expect(labelEls.length).toBeGreaterThan(0);
      labelEls.forEach((el) => {
        expect(el.style.color, `${key} label color`).toContain('var(--text-muted)');
        expect(el.style.display).not.toBe('none');
        expect(el.style.visibility).not.toBe('hidden');
        if (el.style.opacity !== '') expect(parseFloat(el.style.opacity)).toBeGreaterThanOrEqual(0.75);
        let node = el.parentElement;
        while (node && node !== strip) {
          if (node.style.opacity !== '') {
            expect(parseFloat(node.style.opacity), `${key} container opacity`).toBeGreaterThanOrEqual(0.75);
          }
          expect(node.style.display).not.toBe('none');
          expect(node.style.visibility).not.toBe('hidden');
          node = node.parentElement;
        }
      });
    }
  );

  describe('bidirectional drawer <-> faceplate parameter parity', () => {
    const stripFor = (container, key) =>
      bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === key);
    const sortedKeys = (nodes) => [...new Set(nodes.map((n) => n.getAttribute('data-param-key')))].sort();

    it('MODULE_BOM covers exactly the canonical modules with unique keys per module', () => {
      expect(Object.keys(MODULE_BOM)).toEqual([...MODULE_KEYS]);
      Object.entries(MODULE_BOM).forEach(([id, params]) => {
        const keys = params.map((p) => p.key);
        expect(new Set(keys).size, `${id} duplicate keys`).toBe(keys.length);
      });
    });

    it.each(Object.entries(MODULE_BOM).map(([id, params]) => [id, params]))(
      '%s drawer parameter keys exactly equal Tier 2 faceplate keys (and the BOM)',
      (id, params) => {
        const { container } = render(<MappingDeck />);
        const strip = stripFor(container, id);
        const toggle = strip.querySelector('[role="button"][aria-expanded]');
        fireEvent.click(toggle);

        const faceplate = [
          ...bySlot(strip, 'c2-readout-label'),
          ...bySlot(strip, 'c2-readout-value')
        ];
        const drawerFaders = bySlot(strip, 'c2-drawer-fader');
        const drawerModes = bySlot(strip, 'c2-drawer-mode');
        const drawer = [...drawerFaders, ...drawerModes];
        const bomKeys = params.map((p) => p.key).sort();
        // Enum params (mode) bind to the drawer mode select + faceplate badge; numeric params to faders + readouts
        const numericKeys = params.filter((p) => p.type !== 'enum').map((p) => p.key).sort();
        const enumKeys = params.filter((p) => p.type === 'enum').map((p) => p.key).sort();

        faceplate.forEach((n) => expect(n.getAttribute('data-param-key'), `${id} faceplate node missing data-param-key`).toBeTruthy());
        drawer.forEach((n) => expect(n.getAttribute('data-param-key'), `${id} drawer control missing data-param-key`).toBeTruthy());

        const faceKeys = sortedKeys(faceplate);
        expect(sortedKeys(drawerFaders), `${id} drawer faders vs numeric BOM`).toEqual(numericKeys);
        expect(sortedKeys(drawerModes), `${id} drawer mode select vs enum BOM`).toEqual(enumKeys);
        expect(sortedKeys(drawer), `${id} drawer vs BOM`).toEqual(bomKeys);
        expect(faceKeys, `${id} faceplate vs numeric BOM`).toEqual(numericKeys);
        expect(new Set(faceKeys), `${id} drawer faders vs faceplate`).toEqual(new Set(sortedKeys(drawerFaders)));
      }
    );
  });

  it('reverb renders PRE, DECAY, SIZE, LOCUT and MIX values on the faceplate', () => {
    const { container } = render(<MappingDeck />);
    const strip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === 'reverb');
    expect(bySlot(strip, 'c2-readout-label').map((n) => n.textContent)).toEqual(['PRE', 'DECAY', 'SIZE', 'LOCUT', 'MIX']);
    const values = bySlot(strip, 'c2-readout-value').map((n) => n.textContent);
    expect(values.length).toBe(5);
    expect(values[0]).toMatch(/^\d+ms$/);
    expect(values[1]).toMatch(/^\d+(\.\d)?s$/);
    expect(values[2]).toMatch(/^\d+%$/);
    expect(values[3]).toMatch(/^\d+Hz$/);
    expect(values[4]).toMatch(/^\d+%$/);
  });

  it('reverb drawer exposes the Reverb Lab button and 5 canonical faders', () => {
    const { container } = render(<MappingDeck />);
    const strip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === 'reverb');
    fireEvent.click(strip.querySelector('[role="button"][aria-expanded]'));
    expect(bySlot(strip, 'c2-reverb-lab-btn').length).toBe(1);
    expect(bySlot(strip, 'c2-drawer-fader').map((n) => n.getAttribute('data-param-key'))).toEqual([
      'preDelay', 'decay', 'size', 'lowCut', 'mix'
    ]);
  });
});

describe('Blueprint contract: Zone C3 Master Bus', () => {
  it.each(ZONE_C3.slots.map((s) => [s]))('renders %s', (slot) => {
    const { container } = render(<MasterRack />);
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

describe('Provenance & track naming', () => {
  it('renameTrack updates only the targeted track name', () => {
    const { tracks } = useAppStore.getState();
    const id = tracks[0].id;
    const others = tracks.slice(1).map((t) => t.name);
    act(() => useAppStore.getState().renameTrack(id, 'Vela Lead'));
    const after = useAppStore.getState().tracks;
    expect(after.find((t) => t.id === id).name).toBe('Vela Lead');
    expect(after.slice(1).map((t) => t.name)).toEqual(others);
  });

  it('manifest markdown lists tracks with their provenance', () => {
    const md = buildManifestMarkdown(useAppStore.getState());
    expect(md).toContain('# AstroSonic Provenance Manifest');
    expect(md).toContain('Vela Lead');
    expect(md).toContain('| Track | Dataset |');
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

  const customList = [{ id: 'custom_x', title: 'My Sensor Log', format: 'csv' }];
  const datasets = [
    ['vela-pulsar', []],
    ['kepler-186f', []],
    ['custom_x', customList]
  ];

  it.each(datasets)('every module has distinct, non-empty narratives for %s', (id, custom) => {
    const seen = new Set();
    MODULE_KEYS.forEach((key) => {
      const n = getModulePhysicsNarrative(key, id, custom);
      expect(n.physics.trim().length, `physics ${key}`).toBeGreaterThan(0);
      expect(n.utility.trim().length, `utility ${key}`).toBeGreaterThan(0);
      expect(n.targetName.trim().length).toBeGreaterThan(0);
      expect(n.physics).not.toBe(n.utility);
      seen.add(n.physics);
    });
    expect(seen.size).toBe(MODULE_KEYS.length);
  });

  it('archetype mapping covers all 10 modules for each stock archetype', () => {
    ['pulsar', 'exoplanet', 'high_energy', 'gravitational'].forEach((a) => {
      expect(Object.keys(ARCHETYPE_DSP_MAPPING[a]).sort()).toEqual([...MODULE_KEYS].sort());
    });
  });

  it('custom datasets resolve their title and the module-title template', () => {
    const n = getModulePhysicsNarrative('filter', 'custom_x', customList);
    expect(n.targetName).toBe('My Sensor Log');
    expect(n.physics).toContain(MODULE_REGISTRY.filter.title);
    expect(getModulePhysicsNarrative('filter', 'custom_missing', []).targetName).toBe('Custom Dataset');
  });

  it('transient-kic resolves to the Kepler Red Giant name and asteroseismology narrative', () => {
    const n = getModulePhysicsNarrative('reverb', 'transient-kic', []);
    expect(n.targetName).toBe('Kepler Red Giant (KIC 11026764)');
    expect(n.physics).toMatch(/acoustic cavity/i);
    expect(n.physics).not.toMatch(/transit|exoplanet/i);
    expect(getModulePhysicsNarrative('velocity', 'transient-kic', []).physics).toMatch(/convective turbulence/i);
    expect(ARCHETYPE_DSP_MAPPING.asteroseismology).toBeDefined();
    expect(Object.keys(ARCHETYPE_DSP_MAPPING.asteroseismology).sort()).toEqual([...MODULE_KEYS].sort());
  });

  it('differs between archetypes (dataset-aware)', () => {
    expect(getModulePhysicsNarrative('delay', 'vela-pulsar').physics).not.toBe(
      getModulePhysicsNarrative('delay', 'kepler-186f').physics
    );
  });

  it.each([
    ['vela-pulsar', 'Vela Pulsar'],
    ['kepler-186f', 'Kepler-186f']
  ])('all 10 module tooltips render the active target name for %s', (id, name) => {
    const { tracks, selectedTrackId } = useAppStore.getState();
    const active = tracks.find((t) => t.id === selectedTrackId) || tracks[0];
    useAppStore.getState().setTrackDataType(active.id, id);
    const { container, unmount } = render(<MappingDeck />);
    MODULE_KEYS.forEach((key) => {
      const strip = bySlot(container, ZONE_C2.moduleStrip).find((s) => s.getAttribute('data-module-id') === key);
      const hint = strip.querySelector('.tooltip-hint');
      expect(hint, `tooltip for ${key}`).not.toBeNull();
      act(() => {
        fireEvent.mouseEnter(hint);
      });
      const bubble = document.body.querySelector('.tooltip-floating');
      expect(bubble, `bubble for ${key}`).not.toBeNull();
      const expected = getModulePhysicsNarrative(key, id, []);
      expect(bubble.textContent).toContain(`[${name}]`);
      expect(bubble.textContent).toContain(expected.physics);
      expect(bubble.textContent).toContain(expected.utility);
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

  it('toggleFloatingLab keeps multiple labs open independently with monotonic z-index', () => {
    const { toggleFloatingLab } = useAppStore.getState();
    act(() => toggleFloatingLab('OBSERVATORY'));
    let labs = useAppStore.getState().floatingLabs;
    expect(labs.OBSERVATORY.open).toBe(true);
    expect(labs.INGEST.open).toBe(false);
    const obsZ = labs.OBSERVATORY.zIndex;

    act(() => useAppStore.getState().toggleFloatingLab('INGEST'));
    labs = useAppStore.getState().floatingLabs;
    expect(labs.OBSERVATORY.open).toBe(true);
    expect(labs.INGEST.open).toBe(true);
    expect(labs.INGEST.zIndex).toBeGreaterThan(obsZ);

    // Focusing the observatory raises it above the ingest lab
    act(() => useAppStore.getState().focusFloatingLab('OBSERVATORY'));
    labs = useAppStore.getState().floatingLabs;
    expect(labs.OBSERVATORY.zIndex).toBeGreaterThan(labs.INGEST.zIndex);
    expect(useAppStore.getState().labZCounter).toBe(labs.OBSERVATORY.zIndex);

    // Closing one lab leaves the other untouched
    act(() => useAppStore.getState().toggleFloatingLab('INGEST'));
    labs = useAppStore.getState().floatingLabs;
    expect(labs.INGEST.open).toBe(false);
    expect(labs.OBSERVATORY.open).toBe(true);
    act(() => useAppStore.getState().closeFloatingLab('OBSERVATORY'));
    expect(useAppStore.getState().floatingLabs.OBSERVATORY.open).toBe(false);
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

