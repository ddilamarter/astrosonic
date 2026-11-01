import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { combineDatasetGroups, useDatasetCatalog } from '../../constants/datasetCatalog.js';

// Immutable built-in catalog. Always combine with customDatasets via combineDatasetGroups().
export const STATIC_DATASET_GROUPS = [
  {
    category: 'Solar Dynamics (SDO)',
    items: [
      { id: 'sdo-quiet', title: 'Quiet Sun Convection', desc: '14 days of magnetic bubbling. Evolving ambient pads.' },
      { id: 'sdo-flare', title: 'X-Class Flare (2017)', desc: 'Extreme x-ray flux. Aggressive transient modulations.' },
      { id: 'sdo-cme', title: 'CME Shockwave', desc: 'Coronal mass ejection. Supersonic plasma rumble.' },
      { id: 'solar-parker', title: 'Parker: Alfvénic Switchback', desc: 'Magnetic S-kink stepped pitch jumps.' }
    ]
  },
  {
    category: 'Pulsars & Magnetars',
    items: [
      { id: 'pulsar-vela', title: 'Vela Pulsar (PSR B0833-45)', desc: '11 bursts/sec. Precise cosmic techno metronome.' },
      { id: 'pulsar-crab', title: 'Crab Pulsar', desc: '30 rotations/sec. Machine-gun transient roll.' },
      { id: 'magnetar-sgr', title: 'SGR 1806-20 Starquake', desc: 'Ringing quasi-periodic crust oscillations (QPO).' },
      { id: 'pulsar-grs1915', title: 'GRS 1915+105: Heartbeat', desc: 'Microquasar accretion double pulse.' }
    ]
  },
  {
    category: 'Gravitational Waves (LIGO)',
    items: [
      { id: 'ligo-chirp', title: 'LIGO GW150914', desc: 'Black hole merger. Classic upward sweeping chirp.' },
      { id: 'ligo-neutron', title: 'LIGO GW170817', desc: 'Neutron star collision. Dense, high-frequency riser.' },
      { id: 'ligo-gw190412', title: 'GW190412: Asymmetric Binary', desc: 'Chirp with 3:2 musical fifth harmonic.' },
      { id: 'ligo-gw190521', title: 'GW190521: Sub-Bass Impact', desc: '142 M☉ intermediate-mass BH thump.' }
    ]
  },
  {
    category: 'Exoplanet Photometry',
    items: [
      { id: 'exo-trappist', title: 'TRAPPIST-1b Transit', desc: 'Wide U-shaped light dip. Ideal for rhythmic ducking.' },
      { id: 'exo-kepler', title: 'Kepler-22b Transit', desc: 'Habitable zone transit with steep V-cut & noise.' },
      { id: 'exo-wasp', title: 'WASP-12b Hot Jupiter', desc: 'Tidally distorted egg planet with phase-curve curve.' },
      { id: 'exo-hd189733b', title: 'HD 189733 b: Silicate Storms', desc: 'Scorched wind Doppler & glass rain.' }
    ]
  },
  {
    category: 'Primordial & Interstellar',
    items: [
      { id: 'cmb-planck', title: 'Planck CMB Anisotropy', desc: 'Early universe acoustic peaks. Ethereal primordial hum.' },
      { id: 'voyager-plasma', title: 'Voyager 1 Heliopause', desc: 'Interstellar plasma density whistling glissando.' },
      { id: 'plasma-juno', title: 'Juno: Jovian Auroral Chorus', desc: 'Whistler-mode ascending sci-fi chirps.' },
      { id: 'plasma-cassini', title: 'Cassini: Saturn Ring Rain', desc: 'Micron dust impacts & vinyl crackle.' }
    ]
  },
  {
    category: 'Deep Cosmic Transients',
    items: [
      { id: 'smbh-perseus', title: 'Perseus Cluster SMBH', desc: 'Acoustic pressure ripples. Infrasonic sub-bass drone.' },
      { id: 'frb-repeater', title: 'FRB 121102 (Repeater)', desc: 'Fast Radio Burst with chromatic dispersion sweep.' },
      { id: 'quasar-3c273', title: '3C 273 Quasar Disk', desc: 'Relativistic accretion disk optical reverberation flicker.' },
      { id: 'transient-kic', title: 'Kepler: Red Giant p-Modes', desc: 'Acoustic stellar standing wave chime.' }
    ]
  }
];

// Live catalog (static + 'Custom Ingests'), kept in sync in place with the store so legacy
// consumers that map DATASET_GROUPS at render time (the Track Manager dataset popover) see
// inducted datasets without modification. New code should prefer useDatasetCatalog(STATIC_DATASET_GROUPS).
export const DATASET_GROUPS = [...STATIC_DATASET_GROUPS];

const syncLiveCatalog = (customDatasets) => {
  const next = combineDatasetGroups(STATIC_DATASET_GROUPS, customDatasets);
  DATASET_GROUPS.length = 0;
  DATASET_GROUPS.push(...next);
};
syncLiveCatalog(useAppStore.getState().customDatasets);
useAppStore.subscribe((state, prev) => {
  if (state.customDatasets !== prev.customDatasets) syncLiveCatalog(state.customDatasets);
});

export function DatasetLibrary() {
  const catalog = useDatasetCatalog(STATIC_DATASET_GROUPS);
  const currentDataType = useAppStore((s) => s.currentDataType);
  const setTrackDataType = useAppStore((s) => s.setTrackDataType);
  const activeTrack = useAppStore(
    (s) => (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]
  );
  const activeDataType = activeTrack?.dataType || currentDataType;
  const openModal = useAppStore((s) => s.openModal);
  const openFloatingLab = useAppStore((s) => s.openFloatingLab);

  const activeItem = catalog.flatMap((g) => g.items).find((i) => i.id === activeDataType);
  const totalSets = catalog.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="cyber-panel col-sources w-full min-w-0 flex flex-col overflow-hidden flex-shrink-0 p-4">
      {/* Header */}
      <div className="w-full min-w-0 flex items-center justify-between mb-3 pb-3 border-b border-space-border">
        <h3 className="text-sm font-semibold text-space-text truncate">Telemetry &amp; Observatory</h3>
        <span className="text-xs px-2 py-1 rounded bg-space-accent/10 text-space-accent font-medium">
          {totalSets} Sets
        </span>
      </div>

      {/* Active dataset readout */}
      <div className="w-full min-w-0 px-3 py-2.5 rounded border border-space-border bg-space-accent/10 mb-3">
        <div className="text-xs text-space-muted uppercase tracking-wide">Active Dataset</div>
        <div className="text-sm font-semibold text-space-text truncate">
          {activeItem?.title || activeDataType || 'None'}
        </div>
        {activeItem && (
          <div className="text-xs text-space-muted leading-tight mt-0.5 line-clamp-1">
            {activeItem.desc}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-[var(--border)]">
        <button
          onClick={() => openModal('OBSERVATORY')}
          className="w-full px-2 py-2 rounded text-xs font-semibold border border-space-border text-space-accent bg-space-accent/10 hover:bg-space-accent/20 transition-colors flex items-center justify-center gap-1.5"
        >
          <span>🔭</span>
          <span className="truncate">Observatory</span>
        </button>
        <button
          onClick={() => openFloatingLab('INGEST')}
          className="w-full px-2 py-2 rounded text-xs font-semibold border border-space-border text-space-accent bg-space-accent/10 hover:bg-space-accent/20 transition-colors flex items-center justify-center gap-1.5"
        >
          <span>🧪</span>
          <span className="truncate">Ingest Lab</span>
        </button>
      </div>
    </div>
  );
}

