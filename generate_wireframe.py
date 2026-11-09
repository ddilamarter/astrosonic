import json

def generate_ingest_lab():
    elements = []
    elem_id = 0

    def add_rect(x, y, w, h, stroke="#334155", bg="transparent", stroke_style="solid", roundness=2):
        nonlocal elem_id
        elem_id += 1
        r = {
            "id": f"rect_{elem_id}",
            "type": "rectangle",
            "x": x, "y": y, "width": w, "height": h,
            "angle": 0,
            "strokeColor": stroke,
            "backgroundColor": bg,
            "fillStyle": "solid",
            "strokeWidth": 1,
            "strokeStyle": stroke_style,
            "roughness": 0,
            "opacity": 100,
            "roundness": {"type": roundness} if roundness else None,
            "seed": elem_id * 101,
            "version": 1,
            "versionNonce": elem_id,
            "isDeleted": False,
            "boundElements": None,
            "updated": 1,
            "link": None,
            "locked": False
        }
        elements.append(r)
        return r

    def add_text(x, y, text, size=12, color="#94a3b8", bold=False):
        nonlocal elem_id
        elem_id += 1
        t = {
            "id": f"text_{elem_id}",
            "type": "text",
            "x": x, "y": y,
            "width": max(len(text) * int(size * 0.65), 20),
            "height": int(size * 1.3),
            "angle": 0,
            "strokeColor": color,
            "backgroundColor": "transparent",
            "fillStyle": "solid",
            "strokeWidth": 1,
            "strokeStyle": "solid",
            "roughness": 0,
            "opacity": 100,
            "seed": elem_id * 202,
            "version": 1,
            "versionNonce": elem_id,
            "isDeleted": False,
            "text": text,
            "fontSize": size,
            "fontFamily": 3 if bold else 1,
            "textAlign": "left",
            "verticalAlign": "top",
            "containerId": None,
            "originalText": text,
            "autoResize": True
        }
        elements.append(t)
        return t

    # Outer Modal Container (760 x 1060)
    add_rect(20, 20, 760, 1060, stroke="#0891b2", bg="#0a0f1d", roundness=3)
    add_text(35, 32, "⚡ INGEST LAB", size=14, color="#38bdf8", bold=True)
    add_rect(700, 30, 26, 24, stroke="#475569", bg="#1e293b")
    add_text(707, 34, "[ ]", size=11, color="#94a3b8")
    add_rect(732, 30, 26, 24, stroke="#475569", bg="#1e293b")
    add_text(740, 34, "✕", size=11, color="#94a3b8")

    # 1. DROPZONE
    add_rect(35, 68, 730, 136, stroke="#1e293b", bg="#0f172a")
    add_text(45, 76, "1  DROPZONE", size=12, color="#38bdf8", bold=True)
    add_rect(50, 102, 700, 52, stroke="#334155", bg="#0b1120", stroke_style="dashed")
    add_text(160, 118, "Drop .fits / .csv / .tsv / .txt here, or click to browse", size=13, color="#64748b")
    add_rect(50, 164, 175, 28, stroke="#0284c7", bg="#0c4a6e")
    add_text(60, 171, "[ ⚡ Load Stock Dataset ▾ ]", size=11, color="#38bdf8")

    # 2. VIABILITY READOUT
    add_rect(35, 214, 730, 74, stroke="#1e293b", bg="#0f172a")
    add_text(45, 222, "2  VIABILITY READOUT", size=12, color="#38bdf8", bold=True)
    add_text(50, 252, "Awaiting data...", size=13, color="#64748b")

    # 3. TRANSFORMATION CONTROLS
    add_rect(35, 298, 730, 196, stroke="#1e293b", bg="#0f172a")
    add_text(45, 306, "3  TRANSFORMATION CONTROLS", size=12, color="#38bdf8", bold=True)
    add_rect(50, 332, 130, 28, stroke="#06b6d4", bg="#083344")
    add_text(58, 339, "[x] 3σ Sigma-Clipping", size=10, color="#22d3ee")
    add_rect(190, 332, 115, 28, stroke="#06b6d4", bg="#083344")
    add_text(198, 339, "[x] Polar Inversion", size=10, color="#22d3ee")
    add_rect(315, 332, 110, 28, stroke="#334155", bg="#1e293b")
    add_text(325, 339, "[ ] Delta Mode (Δ)", size=10, color="#94a3b8")
    add_rect(435, 332, 105, 28, stroke="#334155", bg="#1e293b")
    add_text(445, 339, "[ ] Auto-Detrend", size=10, color="#94a3b8")

    add_text(50, 374, "Resolution", size=11, color="#94a3b8")
    add_rect(50, 391, 180, 28, stroke="#0284c7", bg="#0b1120")
    add_text(60, 397, "2048 pts               ▾", size=11, color="#e2e8f0")
    add_text(250, 374, "Jitter Smoothing", size=11, color="#94a3b8")
    add_rect(250, 391, 150, 28, stroke="#334155", bg="#1e293b")
    add_text(258, 397, "Off | Low | Med | High", size=11, color="#38bdf8")
    add_text(420, 374, "Gaussian Sigma (σ): 0.0 [?]", size=11, color="#94a3b8")
    add_rect(420, 402, 140, 6, stroke="#475569", bg="#334155")
    add_rect(420, 399, 12, 12, stroke="#38bdf8", bg="#0284c7")
    add_text(580, 374, "Dynamic Contrast: 1.0x [?]", size=11, color="#94a3b8")
    add_rect(580, 402, 150, 6, stroke="#475569", bg="#334155")
    add_rect(580, 399, 12, 12, stroke="#38bdf8", bg="#0284c7")

    add_text(50, 431, "Register / Octave Band [?]", size=11, color="#94a3b8")
    add_rect(50, 449, 320, 28, stroke="#0284c7", bg="#0b1120")
    add_text(60, 455, "Mid / Core (120 - 480 Hz)                    ▾", size=11, color="#e2e8f0")
    add_text(400, 431, "Pitch Quantize [?]", size=11, color="#94a3b8")
    add_rect(400, 449, 330, 28, stroke="#0284c7", bg="#0b1120")
    add_text(410, 455, "Continuous                                   ▾", size=11, color="#e2e8f0")


    # 4. AUDITION SANDBOX
    add_rect(35, 504, 730, 220, stroke="#1e293b", bg="#0f172a")
    add_text(45, 512, "4  AUDITION SANDBOX", size=12, color="#38bdf8", bold=True)
    add_rect(50, 534, 700, 80, stroke="#334155", bg="#050811")
    add_text(280, 568, "[ Waveform / Scope Display Area ]", size=12, color="#475569")
    add_rect(50, 624, 110, 28, stroke="#0284c7", bg="#0c4a6e")
    add_text(60, 631, "[ ▶ AUDITION ]", size=11, color="#38bdf8")
    add_text(175, 631, "Timbre:", size=11, color="#94a3b8")
    add_rect(225, 624, 130, 28, stroke="#334155", bg="#0b1120")
    add_text(235, 631, "Pure Sub-Sine ▾", size=11, color="#e2e8f0")
    add_text(50, 664, "Bus:  (A) Raw Physics", size=11, color="#94a3b8")
    add_rect(190, 657, 95, 26, stroke="#06b6d4", bg="#083344")
    add_text(198, 663, "(B) Mastered", size=11, color="#22d3ee")
    add_text(295, 664, "Isolated preview bus (bypasses master)", size=10, color="#64748b")
    add_text(50, 697, "VOL", size=10, color="#64748b")
    add_rect(75, 702, 630, 4, stroke="#334155", bg="#1e293b")
    add_rect(385, 698, 12, 12, stroke="#38bdf8", bg="#06b6d4")
    add_text(715, 695, "50%", size=10, color="#38bdf8")

    # 5. INDUCTION BAR
    add_rect(35, 734, 730, 330, stroke="#1e293b", bg="#0f172a")
    add_text(45, 742, "5  INDUCTION BAR", size=12, color="#38bdf8", bold=True)
    add_text(50, 767, "DATASET NAME", size=10, color="#94a3b8")
    add_rect(50, 781, 700, 30, stroke="#e2e8f0", bg="#0b1120")
    add_text(60, 789, "e.g. Kepler Candidate Transit or Coastal Water Level", size=11, color="#f8fafc")
    add_rect(50, 819, 700, 28, stroke="#334155", bg="#0b1120")
    add_text(60, 826, "Short summary (e.g. Exoplanet transit in Cygnus)", size=11, color="#64748b")
    add_text(50, 855, "[-] Optional: Tell the story of this dataset - origin, interesting facts, etc.", size=10, color="#38bdf8")
    add_rect(50, 872, 700, 28, stroke="#334155", bg="#0b1120")
    add_text(60, 879, "Telescope / observatory (optional)", size=11, color="#64748b")
    add_rect(50, 908, 700, 75, stroke="#334155", bg="#0b1120")
    add_text(60, 918, "e.g. Recorded by Kepler during Campaign 12; measures orbital transit dips...", size=11, color="#64748b")
    add_rect(50, 998, 700, 42, stroke="#0284c7", bg="#083344")
    add_text(290, 1011, "[ INDUCT TO OBSERVATORY ]", size=13, color="#38bdf8", bold=True)

    return {
        "type": "excalidraw",
        "version": 2,
        "source": "https://excalidraw.com",
        "elements": elements,
        "appState": {
            "viewBackgroundColor": "#060913",
            "gridSize": None
        },
        "files": {}
    }

if __name__ == "__main__":
    doc = generate_ingest_lab()
    with open("ingest_lab.excalidraw", "w") as f:
        json.dump(doc, f, indent=2)
    print("Wrote ingest_lab.excalidraw successfully.")
