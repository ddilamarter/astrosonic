import React from 'react';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { render, act } from '@testing-library/react';
import { Header } from '../components/Header/Header.jsx';
import TrackManager from '../components/TrackManager.jsx';
import { VisualizerDeck } from '../components/Deck/VisualizerDeck.jsx';
import { MappingDeck } from '../components/Deck/MappingDeck.jsx';
import { MasterRack } from '../components/Rack/MasterRack.jsx';
import { useAppStore } from '../store/useAppStore.js';
import { buildManifestMarkdown } from '../export/manifest-export.js';
import { serializeSessionBundle, parseSessionFile, float32ToBase64, base64ToFloat32 } from '../export/session-file.js';
import { DATASET_PROVENANCE, getProvenanceForDataset, DEFAULT_SIZZLE } from '../constants/datasetProvenance.js';
import { MODULE_REGISTRY, SIGNAL_FLOW_NODES } from '../constants/moduleRegistry.js';
import {
  HEADER_ELEMENTS,
  MODULE_KEYS,
  SIGNAL_FLOW_LABELS,
  ZONE_C1,
  ZONE_C2,
  ZONE_C3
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
    expect(s.floatingLab.open).toBe(false);
    expect(s.tracks[0].mappingModules.delay).toBeTruthy();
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

