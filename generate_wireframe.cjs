const fs = require('fs');

function generateIngestLab() {
  const elements = [];
  let elemId = 0;

  function addRect(x, y, w, h, stroke="#334155", bg="transparent", strokeStyle="solid", roundness=2) {
    elemId++;
    elements.push({
      id: `rect_${elemId}`, type: "rectangle",
      x, y, width: w, height: h, angle: 0,
      strokeColor: stroke, backgroundColor: bg,
      fillStyle: "solid", strokeWidth: 1, strokeStyle,
      roughness: 0, opacity: 100,
      roundness: roundness ? { type: roundness } : null,
      seed: elemId * 101, version: 1, versionNonce: elemId,
      isDeleted: false, boundElements: null, updated: 1, link: null, locked: false
    });
  }

  function addText(x, y, text, size=12, color="#94a3b8", bold=false) {
    elemId++;
    elements.push({
      id: `text_${elemId}`, type: "text",
      x, y, width: Math.max(text.length * Math.floor(size * 0.65), 20),
      height: Math.floor(size * 1.3), angle: 0,
      strokeColor: color, backgroundColor: "transparent",
      fillStyle: "solid", strokeWidth: 1, strokeStyle: "solid",
      roughness: 0, opacity: 100, seed: elemId * 202,
      version: 1, versionNonce: elemId, isDeleted: false,
      text, fontSize: size, fontFamily: bold ? 3 : 1,
      textAlign: "left", verticalAlign: "top",
      containerId: null, originalText: text, autoResize: true
    });
  }

  addRect(20, 20, 760, 1060, "#0891b2", "#0a0f1d", "solid", 3);
  addText(35, 32, "\u26A1 INGEST LAB", 14, "#38bdf8", true);
  addRect(700, 30, 26, 24, "#475569", "#1e293b");
  addText(707, 34, "[ ]", 11, "#94a3b8");
  addRect(732, 30, 26, 24, "#475569", "#1e293b");
  addText(740, 34, "\u2715", 11, "#94a3b8");

  addRect(35, 68, 730, 136, "#1e293b", "#0f172a");
  addText(45, 76, "1  DROPZONE", 12, "#38bdf8", true);
  addRect(50, 102, 700, 52, "#334155", "#0b1120", "dashed");
  addText(160, 118, "Drop .fits / .csv / .tsv / .txt here, or click to browse", 13, "#64748b");
  addRect(50, 164, 175, 28, "#0284c7", "#0c4a6e");
  addText(60, 171, "[ \u26A1 Load Stock Dataset \u25BE ]", 11, "#38bdf8");

  addRect(35, 214, 730, 74, "#1e293b", "#0f172a");
  addText(45, 222, "2  VIABILITY READOUT", 12, "#38bdf8", true);
  addText(50, 252, "Awaiting data...", 13, "#64748b");

  addRect(35, 298, 730, 196, "#1e293b", "#0f172a");
  addText(45, 306, "3  TRANSFORMATION CONTROLS", 12, "#38bdf8", true);
  addRect(50, 332, 130, 28, "#06b6d4", "#083344");
  addText(58, 339, "[x] 3\u03C3 Sigma-Clipping", 10, "#22d3ee");
  addRect(190, 332, 115, 28, "#06b6d4", "#083344");
  addText(198, 339, "[x] Polar Inversion", 10, "#22d3ee");
  addRect(315, 332, 110, 28, "#334155", "#1e293b");
  addText(325, 339, "[ ] Delta Mode (\u0394)", 10, "#94a3b8");
  addRect(435, 332, 105, 28, "#334155", "#1e293b");
  addText(445, 339, "[ ] Auto-Detrend", 10, "#94a3b8");

  addText(50, 374, "Resolution", 11, "#94a3b8");
  addRect(50, 391, 180, 28, "#0284c7", "#0b1120");
  addText(60, 397, "2048 pts               \u25BE", 11, "#e2e8f0");
  addText(250, 374, "Jitter Smoothing", 11, "#94a3b8");
  addRect(250, 391, 150, 28, "#334155", "#1e293b");
  addText(258, 397, "Off | Low | Med | High", 11, "#38bdf8");
  addText(420, 374, "Gaussian Sigma (\u03C3): 0.0 [?]", 11, "#94a3b8");
  addRect(420, 402, 140, 6, "#475569", "#334155");
  addRect(420, 399, 12, 12, "#38bdf8", "#0284c7");
  addText(580, 374, "Dynamic Contrast: 1.0x [?]", 11, "#94a3b8");
  addRect(580, 402, 150, 6, "#475569", "#334155");
  addRect(580, 399, 12, 12, "#38bdf8", "#0284c7");

  addText(50, 431, "Register / Octave Band [?]", 11, "#94a3b8");
  addRect(50, 449, 320, 28, "#0284c7", "#0b1120");
  addText(60, 455, "Mid / Core (120 - 480 Hz)                    \u25BE", 11, "#e2e8f0");
  addText(400, 431, "Pitch Quantize [?]", 11, "#94a3b8");
  addRect(400, 449, 330, 28, "#0284c7", "#0b1120");
  addText(410, 455, "Continuous                                   \u25BE", 11, "#e2e8f0");

  addRect(35, 504, 730, 220, "#1e293b", "#0f172a");
  addText(45, 512, "4  AUDITION SANDBOX", 12, "#38bdf8", true);
  addRect(50, 534, 700, 80, "#334155", "#050811");
  addText(280, 568, "[ Waveform / Scope Display Area ]", 12, "#475569");
  addRect(50, 624, 110, 28, "#0284c7", "#0c4a6e");
  addText(60, 631, "[ \u25B6 AUDITION ]", 11, "#38bdf8");
  addText(175, 631, "Timbre:", 11, "#94a3b8");
  addRect(225, 624, 130, 28, "#334155", "#0b1120");
  addText(235, 631, "Pure Sub-Sine \u25BE", 11, "#e2e8f0");
  addText(50, 664, "Bus:  (A) Raw Physics", 11, "#94a3b8");
  addRect(190, 657, 95, 26, "#06b6d4", "#083344");
  addText(198, 663, "(B) Mastered", 11, "#22d3ee");
  addText(295, 664, "Isolated preview bus (bypasses master)", 10, "#64748b");
  addText(50, 697, "VOL", 10, "#64748b");
  addRect(75, 702, 630, 4, "#334155", "#1e293b");
  addRect(385, 698, 12, 12, "#38bdf8", "#06b6d4");
  addText(715, 695, "50%", 10, "#38bdf8");

  addRect(35, 734, 730, 330, "#1e293b", "#0f172a");
  addText(45, 742, "5  INDUCTION BAR", 12, "#38bdf8", true);
  addText(50, 767, "DATASET NAME", 10, "#94a3b8");
  addRect(50, 781, 700, 30, "#e2e8f0", "#0b1120");
  addText(60, 789, "e.g. Kepler Candidate Transit or Coastal Water Level", 11, "#f8fafc");
  addRect(50, 819, 700, 28, "#334155", "#0b1120");
  addText(60, 826, "Short summary (e.g. Exoplanet transit in Cygnus)", 11, "#64748b");
  addText(50, 855, "[-] Optional: Tell the story of this dataset - origin, interesting facts, etc.", 10, "#38bdf8");
  addRect(50, 872, 700, 28, "#334155", "#0b1120");
  addText(60, 879, "Telescope / observatory (optional)", 11, "#64748b");
  addRect(50, 908, 700, 75, "#334155", "#0b1120");
  addText(60, 918, "e.g. Recorded by Kepler during Campaign 12; measures orbital transit dips...", 11, "#64748b");
  addRect(50, 998, 700, 42, "#0284c7", "#083344");
  addText(290, 1011, "[ INDUCT TO OBSERVATORY ]", 13, "#38bdf8", true);

  return {
    type: "excalidraw", version: 2, source: "https://excalidraw.com",
    elements, appState: { viewBackgroundColor: "#060913", gridSize: null }, files: {}
  };
}

const doc = generateIngestLab();
fs.writeFileSync("ingest_lab.excalidraw", JSON.stringify(doc, null, 2));
console.log("Wrote ingest_lab.excalidraw successfully.");
