import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';

export const DATASET_GROUPS = [
  {
    category: 'Solar Dynamics (SDO)',
    items: [
      { id: 'sdo-quiet', title: 'Quiet Sun Convection', desc: '14 days of magnetic bubbling. Evolving ambient pads.' },
      { id: 'sdo-flare', title: 'X-Class Flare (2017)', desc: 'Extreme x-ray flux. Aggressive transient modulations.' },
      { id: 'sdo-cme', title: 'CME Shockwave', desc: 'Coronal mass ejection. Supersonic plasma rumble.' }
    ]
  },
  {
    category: 'Pulsars & Magnetars',
    items: [
      { id: 'pulsar-vela', title: 'Vela Pulsar (PSR B0833-45)', desc: '11 bursts/sec. Precise cosmic techno metronome.' },
      { id: 'pulsar-crab', title: 'Crab Pulsar', desc: '30 rotations/sec. Machine-gun transient roll.' },
      { id: 'magnetar-sgr', title: 'SGR 1806-20 Starquake', desc: 'Ringing quasi-periodic crust oscillations (QPO).' }
    ]
  },
  {
    category: 'Gravitational Waves (LIGO)',
    items: [
      { id: 'ligo-chirp', title: 'LIGO GW150914', desc: 'Black hole merger. Classic upward sweeping chirp.' },
      { id: 'ligo-neutron', title: 'LIGO GW170817', desc: 'Neutron star collision. Dense, high-frequency riser.' }
    ]
  },
  {
    category: 'Exoplanet Photometry',
    items: [
      { id: 'exo-trappist', title: 'TRAPPIST-1b Transit', desc: 'Wide U-shaped light dip. Ideal for rhythmic ducking.' },
      { id: 'exo-kepler', title: 'Kepler-22b Transit', desc: 'Habitable zone transit with steep V-cut & noise.' },
      { id: 'exo-wasp', title: 'WASP-12b Hot Jupiter', desc: 'Tidally distorted egg planet with phase-curve curve.' }
    ]
  },
  {
    category: 'Primordial & Interstellar',
    items: [
      { id: 'cmb-planck', title: 'Planck CMB Anisotropy', desc: 'Early universe acoustic peaks. Ethereal primordial hum.' },
      { id: 'voyager-plasma', title: 'Voyager 1 Heliopause', desc: 'Interstellar plasma density whistling glissando.' }
    ]
  },
  {
    category: 'Deep Cosmic Transients',
    items: [
      { id: 'smbh-perseus', title: 'Perseus Cluster SMBH', desc: 'Acoustic pressure ripples. Infrasonic sub-bass drone.' },
      { id: 'frb-repeater', title: 'FRB 121102 (Repeater)', desc: 'Fast Radio Burst with chromatic dispersion sweep.' },
      { id: 'quasar-3c273', title: '3C 273 Quasar Disk', desc: 'Relativistic accretion disk optical reverberation flicker.' }
    ]
  }
];

export function DatasetLibrary() {
  const currentDataType = useAppStore((s) => s.currentDataType);
  const setDataType = useAppStore((s) => s.setDataType);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);

  const term = searchQuery.toLowerCase().trim();

  return (
    <div className="col-left w-[300px] flex-shrink-0 flex flex-col overflow-y-auto">
      <input
        type="text"
        className="search-bar"
        placeholder="🔍 Search 16 celestial datasets..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
      <div id="libraryContainer" style={{ overflowY: 'auto', flex: 1, paddingRight: '5px' }}>
        {DATASET_GROUPS.map((group) => {
          const filteredItems = group.items.filter(
            (item) =>
              term === '' ||
              item.title.toLowerCase().includes(term) ||
              item.desc.toLowerCase().includes(term)
          );

          if (filteredItems.length === 0) return null;

          return (
            <details key={group.category} className="dataset-group" open>
              <summary className="dataset-category">{group.category}</summary>
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className={`dataset-item ${currentDataType === item.id ? 'active' : ''}`}
                  onClick={() => setDataType(item.id)}
                >
                  <div className="dataset-title">{item.title}</div>
                  <div className="dataset-desc">{item.desc}</div>
                </div>
              ))}
            </details>
          );
        })}
      </div>
    </div>
  );
}

