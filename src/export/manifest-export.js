import { getDatasetProvenance, getProvenanceForDataset } from '../constants/datasetProvenance.js';
import { computeMetricBar } from '../store/useAppStore.js';

const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

/**
 * Pure: builds the provenance manifest (markdown) from a store state snapshot.
 * Never touches audio nodes or buffers.
 */
export function buildManifestMarkdown(state, now = new Date()) {
  const tracks = state?.tracks || [];
  const custom = state?.customDatasets || [];
  const metric = computeMetricBar(state?.bpm, state?.totalBars);

  const lines = [
    '# AstroSonic Provenance Manifest',
    '',
    `Generated: ${now.toISOString()}`,
    '',
    '## Session',
    '',
    `- Tempo: ${state?.bpm} BPM`,
    `- Phrase: ${state?.totalBars} bars (${metric.phraseSeconds.toFixed(2)} s)`,
    `- Scale: ${state?.scale}`,
    `- Master volume: ${state?.masterVolume}%`,
    `- Event Horizon Ceiling: ${state?.masterLimiterMode}`,
    '',
    '## Tracks',
    '',
    '| Track | Dataset | Object | Mission | Instrument | Archive | Source |',
    '| --- | --- | --- | --- | --- | --- | --- |'
  ];

  tracks.forEach((t) => {
    const prov = getDatasetProvenance(t.dataType, custom);
    lines.push(
      `| ${cell(t.name || `Track ${t.id}`)} | ${cell(t.dataType)} | ${cell(prov.object)} | ${cell(prov.mission)} | ${cell(prov.instrument)} | ${cell(prov.archive)} | ${cell(prov.url || 'n/a')} |`
    );
  });

  tracks.forEach((t) => {
    lines.push(
      '',
      '### Celestial Sizzle & Provenance Story',
      '',
      `**${t.name || `Track ${t.id}`}**`,
      '',
      getProvenanceForDataset(t.dataType, custom).sizzle
    );
  });

  lines.push('', '## Mixer', '', '| Track | Volume | Pan | Mute | Solo |', '| --- | --- | --- | --- | --- |');
  tracks.forEach((t) => {
    const m = t.mixer || {};
    lines.push(`| ${cell(t.name || `Track ${t.id}`)} | ${m.volume} | ${m.pan} | ${m.mute ? 'yes' : 'no'} | ${m.solo ? 'yes' : 'no'} |`);
  });

  lines.push('', '---', 'Data are sonified by AstroSonic; cite the listed mission and archive for the underlying observations.', '');
  return lines.join('\n');
}

export function manifestFileName(state) {
  return `AstroSonic_Manifest_${state?.totalBars}Bar_${state?.bpm}BPM.md`;
}

/** Browser download of the manifest for the given state snapshot. */
export function downloadManifest(state) {
  const blob = new Blob([buildManifestMarkdown(state)], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = manifestFileName(state);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
