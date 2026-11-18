// Shared Pinpoint Triage helpers: thresholds, diagnosis mapping, table printer and GATE STATUS line.
// Imported by e2e/triage-crawler.spec.js and e2e/triage-shaper.spec.js (keep both specs under 150 lines).

// Audible threshold: 02 PITCH detunes down or straddles an inter-note rest, so a 1200ms window with a low
// RMS floor (0.0015) avoids false FAILs on quiet light-curve troughs while still rejecting true silence.
export const AUDIBLE_RMS_MIN = 0.0015;
export const CAPTURE_MS = 1200;

export const fmt = (n, d = 4) => (Number.isFinite(n) ? n.toFixed(d) : 'n/a');

// Maps a failing row to the most likely root cause so the DIAGNOSIS line names the exact mismatch.
export function diagnose(r) {
  if (r.pass) return '';
  if (r.check === 'FREE WAVE audio rate' && /85%=0\.0000Hz/.test(r.audio)) return 'LIVE DSP MODULATOR AT 0 Hz (20ms tap recorded no target at 85% RATE; voice shaper/enable not live)';
  if (r.check === 'FREE WAVE visual rate' && /85%=0\.0000Hz/.test(r.visual)) return 'GHOST NEEDLE FROZEN (visual rate 0 Hz at 85% RATE)';
  if (/visual/.test(r.check) && /span=0\.00\d/.test(r.visual)) return 'GHOST NEEDLE FROZEN (corridor span < 0.01 across window)';
  if (/visual/.test(r.check)) return 'GHOST NEEDLE SHAPE MISMATCH (count / direction / corridor bounds)';
  if (/MID WIDEN/.test(r.check)) return 'MID WIDEN STEREO SPREAD BELOW 0.05 (corridor width not reaching the M/S stage)';
  return 'LIVE AUDIO NOT MODULATED (stereo / envelope / ZCR delta below threshold)';
}

// Prints the PINPOINT TRIAGE TABLE, DIAGNOSIS lines and the GATE STATUS line; returns the pass count.
export function printPinpointTable(rows) {
  console.log('PINPOINT TRIAGE TABLE');
  console.log(`${'MODULE'.padEnd(14)}${'CHECK'.padEnd(24)}${'RESULT'.padEnd(8)}${'VISUAL'.padEnd(44)}AUDIO`);
  for (const r of rows) {
    console.log(`${r.module.padEnd(14)}${r.check.padEnd(24)}${(r.pass ? 'PASS' : 'FAIL').padEnd(8)}${String(r.visual).padEnd(44)}${r.audio}${r.detail ? `  [${r.detail}]` : ''}`);
    if (!r.pass) console.log(`DIAGNOSIS: ${r.module} | ${r.check} -> ${diagnose(r)}`);
  }
  const passCount = rows.filter((r) => r.pass).length;
  console.log(passCount < rows.length
    ? `GATE STATUS: BLOCKED (${passCount}/${rows.length}) — DO NOT RUN MANUAL UAT`
    : `GATE STATUS: PASS (${passCount}/${rows.length})`);
  return passCount;
}

export const failedChecks = (rows) => rows.filter((r) => !r.pass).map((r) => `${r.module} | ${r.check}`);
