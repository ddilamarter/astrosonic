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
  wholeTone: [0, 2, 4, 6, 8, 10],
  // Modes & Exotic (practical keys). Existing keys above are unchanged.
  cDorian: [0, 2, 3, 5, 7, 9, 10],
  eDorian: [1, 2, 4, 6, 7, 9, 11],
  fsDorian: [1, 3, 4, 6, 8, 9, 11],
  ePhrygian: [0, 2, 4, 5, 7, 9, 11],
  fsPhrygian: [1, 2, 4, 6, 7, 9, 11],
  cLydian: [0, 2, 4, 6, 7, 9, 11],
  eLydian: [1, 3, 4, 6, 8, 10, 11],
  gLydian: [1, 2, 4, 6, 7, 9, 11],
  gMixolydian: [0, 2, 4, 5, 7, 9, 11],
  aMixolydian: [1, 2, 4, 6, 7, 9, 11],
  dMixolydian: [0, 2, 4, 6, 7, 9, 11],
  bLocrian: [0, 2, 4, 5, 7, 9, 11],
  cHarmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  aHarmonicMinor: [0, 2, 4, 5, 8, 9, 11],
  bHarmonicMinor: [1, 2, 4, 6, 7, 10, 11],
  cMelodicMinor: [0, 2, 3, 5, 7, 9, 11],
  aMelodicMinor: [0, 2, 4, 6, 8, 9, 11],
  cPhrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  ePhrygianDominant: [0, 2, 4, 5, 8, 9, 11],
  cHirajoshi: [0, 2, 3, 7, 8],
  aHirajoshi: [0, 4, 5, 9, 11],
  cWholeTone: [0, 2, 4, 6, 8, 10],
  // Beginner key set (12 roots, C through B). Existing keys above are unchanged.
  dbMinorPent: [1, 4, 6, 8, 11],
  dMinorPent: [0, 2, 5, 7, 9],
  ebMinorPent: [1, 3, 6, 8, 10],
  eMinorPent: [2, 4, 7, 9, 11],
  fMinorPent: [0, 3, 5, 8, 10],
  fsMinorPent: [1, 4, 6, 9, 11],
  abMinorPent: [1, 3, 6, 8, 11],
  aMinorPent: [0, 2, 4, 7, 9],
  bbMinorPent: [1, 3, 5, 8, 10],
  bMinorPent: [2, 4, 6, 9, 11],
  cNaturalMinor: [0, 2, 3, 5, 7, 8, 10],
  dbNaturalMinor: [1, 3, 4, 6, 8, 9, 11],
  dNaturalMinor: [0, 2, 4, 5, 7, 9, 10],
  ebNaturalMinor: [1, 3, 5, 6, 8, 10, 11],
  fNaturalMinor: [0, 1, 3, 5, 7, 8, 10],
  fsNaturalMinor: [1, 2, 4, 6, 8, 9, 11],
  gNaturalMinor: [0, 2, 3, 5, 7, 9, 10],
  abNaturalMinor: [1, 3, 4, 6, 8, 10, 11],
  bbNaturalMinor: [0, 1, 3, 5, 6, 8, 10],
  bNaturalMinor: [1, 2, 4, 6, 7, 9, 11],
  cMajor: [0, 2, 4, 5, 7, 9, 11],
  dbMajor: [0, 1, 3, 5, 6, 8, 10],
  dMajor: [1, 2, 4, 6, 7, 9, 11],
  ebMajor: [0, 2, 3, 5, 7, 8, 10],
  eMajor: [1, 3, 4, 6, 8, 9, 11],
  fMajor: [0, 2, 4, 5, 7, 9, 10],
  fsMajor: [1, 3, 5, 6, 8, 10, 11],
  gMajor: [0, 2, 4, 6, 7, 9, 11],
  abMajor: [0, 1, 3, 5, 7, 8, 10],
  aMajor: [1, 2, 4, 6, 8, 9, 11],
  bbMajor: [0, 2, 3, 5, 7, 9, 10],
  bMajor: [1, 3, 4, 6, 8, 10, 11]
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
  wholeTone: 60,
  cDorian: 60,
  eDorian: 64,
  fsDorian: 66,
  ePhrygian: 64,
  fsPhrygian: 66,
  cLydian: 60,
  eLydian: 64,
  gLydian: 67,
  gMixolydian: 67,
  aMixolydian: 69,
  dMixolydian: 62,
  bLocrian: 71,
  cHarmonicMinor: 60,
  aHarmonicMinor: 69,
  bHarmonicMinor: 71,
  cMelodicMinor: 60,
  aMelodicMinor: 69,
  cPhrygianDominant: 60,
  ePhrygianDominant: 64,
  cHirajoshi: 60,
  aHirajoshi: 69,
  cWholeTone: 60,
  dbMinorPent: 61,
  dMinorPent: 62,
  ebMinorPent: 63,
  eMinorPent: 64,
  fMinorPent: 65,
  fsMinorPent: 66,
  abMinorPent: 68,
  aMinorPent: 69,
  bbMinorPent: 70,
  bMinorPent: 71,
  cNaturalMinor: 60,
  dbNaturalMinor: 61,
  dNaturalMinor: 62,
  ebNaturalMinor: 63,
  fNaturalMinor: 65,
  fsNaturalMinor: 66,
  gNaturalMinor: 67,
  abNaturalMinor: 68,
  bbNaturalMinor: 70,
  bNaturalMinor: 71,
  cMajor: 60,
  dbMajor: 61,
  dMajor: 62,
  ebMajor: 63,
  eMajor: 64,
  fMajor: 65,
  fsMajor: 66,
  gMajor: 67,
  abMajor: 68,
  aMajor: 69,
  bbMajor: 70,
  bMajor: 71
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
