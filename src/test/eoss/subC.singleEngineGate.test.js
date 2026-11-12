/**
 * Sub-C EOSS structural gate: "Single L3 Engine".
 * Live UI code under src/components/ must not synthesize audio. Oscillators / ScriptProcessors / sample
 * generation belong to src/dsp/. The only sanctioned exception is StagingAudio (stagingAudio.js):
 *  - a thin AudioBufferSourceNode player for renderRawLoopBuffer output (createBuffer/copyToChannel/createBufferSource)
 *  - an isolated no-vault sandbox voice delimited by [SANDBOX-FALLBACK-BEGIN] / [SANDBOX-FALLBACK-END]
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const COMPONENTS_DIR = resolve(HERE, '../../components');
const ROOT_DIR = resolve(HERE, '../../..');
const STAGING_AUDIO = 'src/components/archetypes/StagingBay/stagingAudio.js';
const BEGIN = '[SANDBOX-FALLBACK-BEGIN]';
const END = '[SANDBOX-FALLBACK-END]';

const ALWAYS_FORBIDDEN = [
  { name: 'createScriptProcessor', re: /\bcreateScriptProcessor\s*\(/ },
  { name: 'AudioWorkletNode', re: /\bnew\s+AudioWorkletNode\b/ }
];
const OSCILLATOR_RE = /\bcreateOscillator\s*\(/;
// Write-side AudioBuffer APIs only. getChannelData is read-only analysis (waveform peaks) and is permitted.
const SAMPLE_BUFFER_API_RE = /\b(createBuffer|copyToChannel)\s*\(/;
const TRIG_SYNTH_RE = /\bMath\.(sin|cos)\s*\(/;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const toRel = (p) => relative(ROOT_DIR, p).split('\\').join('/');
const files = walk(COMPONENTS_DIR).map((abs) => ({ path: toRel(abs), src: readFileSync(abs, 'utf8') }));

// Removes the sanctioned sandbox region so only code outside it is audited for oscillators.
function stripSandbox(src) {
  const start = src.indexOf(BEGIN);
  const end = src.indexOf(END);
  if (start < 0 || end < start) return src;
  return src.slice(0, start) + src.slice(end + END.length);
}

describe('Sub-C EOSS single L3 engine gate: src/components cannot synthesize audio', () => {
  it('scans the live component tree (non-vacuous)', () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files.some((f) => f.path === STAGING_AUDIO)).toBe(true);
  });

  it('StagingAudio sandbox region is delimited exactly once', () => {
    const staging = files.find((f) => f.path === STAGING_AUDIO);
    expect(staging.src.split(BEGIN).length - 1).toBe(1);
    expect(staging.src.split(END).length - 1).toBe(1);
  });

  it.each(ALWAYS_FORBIDDEN.map((p) => p.name))('no live component uses %s', (name) => {
    const { re } = ALWAYS_FORBIDDEN.find((p) => p.name === name);
    const offenders = files.filter((f) => re.test(f.src)).map((f) => f.path);
    expect(offenders).toEqual([]);
  });

  it('createOscillator appears only inside the StagingAudio sandbox region', () => {
    const offenders = files
      .filter((f) => OSCILLATOR_RE.test(f.path === STAGING_AUDIO ? stripSandbox(f.src) : f.src))
      .map((f) => f.path);
    expect(offenders).toEqual([]);
    const staging = files.find((f) => f.path === STAGING_AUDIO);
    expect(OSCILLATOR_RE.test(staging.src)).toBe(true);
  });

  it('only StagingAudio touches raw AudioBuffer sample APIs (thin player, no synthesis)', () => {
    const offenders = files
      .filter((f) => f.path !== STAGING_AUDIO && SAMPLE_BUFFER_API_RE.test(f.src))
      .map((f) => f.path);
    expect(offenders).toEqual([]);
  });

  it('StagingAudio performs no trigonometric sample generation (samples come from src/dsp)', () => {
    const staging = files.find((f) => f.path === STAGING_AUDIO);
    expect(TRIG_SYNTH_RE.test(staging.src)).toBe(false);
    expect(staging.src).toMatch(/from '\.\.\/\.\.\/\.\.\/dsp\/raw-renderer\.js'/);
  });
});
