// Musical scale constants (pitch mapping, MIDI export, conditioning)
// Extracted from data-generators.js to isolate pure constants from data generation logic.

export const scalePitchClasses = {
  cMinorPent: [0, 3, 5, 7, 10],
  gMinorPent: [0, 2, 5, 7, 10],
  aMinor: [0, 2, 4, 5, 7, 9, 11],
  dDorian: [0, 2, 4, 5, 7, 9, 11],
  cMajorPent: [0, 2, 4, 7, 9],
  eMinor: [0, 2, 4, 6, 7, 9, 11],
  fLydian: [0, 2, 4, 5, 7, 9, 11],
  cosmicPhrygian: [0, 2, 3, 6, 7, 9, 10],
  wholeTone: [0, 2, 4, 6, 8, 10]
};

export const scaleRootMidi = {
  cMinorPent: 60,
  gMinorPent: 55,
  aMinor: 57,
  dDorian: 62,
  cMajorPent: 60,
  eMinor: 64,
  fLydian: 65,
  cosmicPhrygian: 62,
  wholeTone: 60
};

export function getNearestScaleFreq(freq, scaleKey) {
  if (freq <= 10) return freq;
  const midi = 69 + 12 * Math.log2(freq / 440);
  const roundedMidi = Math.round(midi);
  const semitone = ((roundedMidi % 12) + 12) % 12;
  const allowed = scalePitchClasses[scaleKey] || [0, 2, 3, 5, 7, 8, 10];
  let minDiff = 999, bestDiff = 0;
  for (let i = 0; i < allowed.length; i++) {
    const pc = allowed[i];
    let diff = pc - semitone;
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;
    if (Math.abs(diff) < minDiff) {
      minDiff = Math.abs(diff);
      bestDiff = diff;
    }
  }
  return 440 * Math.pow(2, ((roundedMidi + bestDiff) - 69) / 12);
}
