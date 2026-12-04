// Factory C0 presets 01-08: normalized from Global Preset Candidates session files (generated).
export const SESSION_PRESETS_A = {
  "01-andromeda-saxophone": {
    "id": "01-andromeda-saxophone",
    "name": "Andromeda Saxophone",
    "globalTransport": {
      "bpm": 75,
      "totalBars": 2,
      "scale": "dDorian",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 6,
      "lowMid": 0,
      "mid": 3.4200004577636705,
      "air": 0,
      "lowHz": 107.92082013021924,
      "midLowHz": 500,
      "midHighHz": 1965.5421669318105,
      "airHz": 8000,
      "thresh": -14.499998092651367,
      "ratio": 4,
      "attack": 75.93400381088256,
      "release": 75.75,
      "makeup": 2.7899986267089845,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1,
      "mono": 0,
      "push": 5.8500000000000005,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 0
      },
      "masterLimiterMode": "clean"
    },
    "tracks": [
      {
        "id": 1,
        "name": "01 CELESTIAL BIRD",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "cosmo-m31-hi",
        "archetype": "wavetable",
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "pulse-profile",
            "slew": 12,
            "polarity": "norm",
            "targets": [
              {
                "id": "t1",
                "dest": "09 RHYTHM Gate",
                "depth": 80,
                "muted": false
              },
              {
                "id": "t2",
                "dest": "05 FLT Cutoff",
                "depth": 60,
                "muted": false
              }
            ]
          },
          "lfo1": {
            "rate": "1/8 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "l1",
                "dest": "08 PAN Offset",
                "depth": 40,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "1/4 bar",
            "waveform": "Random S&H",
            "slew": 10,
            "targets": []
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 75,
          "pan": 0,
          "tilt": 42,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -2,
            "snap": 100,
            "depth": 54,
            "glide": 80,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/2",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0,
              "depth": 0.65
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 160,
            "cutoffHigh": 1983,
            "resonance": 7.1,
            "pipSnap": true,
            "mix": 29,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/4",
              "steps": [
                0,
                1,
                0,
                1,
                0,
                1,
                0,
                1
              ],
              "contour": "swell",
              "rate": 0.4,
              "depth": 1
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": false,
            "mode": "silicon",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -25,
            "panRight": 25,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0,
              "depth": 0.57
            },
            "mode": "orbit"
          },
          "delay": {
            "enabled": false,
            "time": "1/8D",
            "feedback": 35,
            "mix": 30,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 2,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 0,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal"
            ],
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/2",
              "steps": [
                1,
                0,
                0,
                1,
                0,
                1,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.4,
              "depth": -0.75
            },
            "thresh": 0,
            "depth": 47,
            "gate": 43,
            "grid": 2
          },
          "arpeggiator": {
            "enabled": false,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 100
          },
          "reverb": {
            "mode": "conv",
            "preset": "Tight Studio Room",
            "preDelay": 6,
            "decay": 0.35,
            "size": 12,
            "diffusion": 25,
            "lowCut": 110,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 100,
            "enabled": true,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            },
            "modulation": 0,
            "irId": "nebula"
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": false,
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      }
    ]
  },
  "02-asteroid-crunch-surprise": {
    "id": "02-asteroid-crunch-surprise",
    "name": "Asteroid Crunch Surprise",
    "globalTransport": {
      "bpm": 145,
      "totalBars": 8,
      "scale": "cosmicPhrygian",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 2.8,
      "lowMid": 0,
      "mid": 0.7,
      "air": 0,
      "lowHz": 107.92082013021924,
      "midLowHz": 500,
      "midHighHz": 1965.5421669318105,
      "airHz": 8000,
      "thresh": -20,
      "ratio": 10,
      "attack": 83.51650381088257,
      "release": 24.84996223449707,
      "makeup": 0,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1.1700000762939453,
      "mono": 0,
      "push": 3.330000686645508,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 117,
        "monoBass": 0
      },
      "masterLimiterMode": "clean"
    },
    "tracks": [
      {
        "id": 2,
        "name": "02 SUB GRAVITY",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "psr-b1913",
        "archetype": "pulse-train",
        "periodMs": 59.03,
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "pulse-profile",
            "slew": 12,
            "polarity": "norm",
            "targets": [
              {
                "id": "t1",
                "dest": "09 RHYTHM Gate",
                "depth": 80,
                "muted": false
              },
              {
                "id": "t2",
                "dest": "05 FLT Cutoff",
                "depth": 60,
                "muted": false
              }
            ]
          },
          "lfo1": {
            "rate": "1/8 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "l1",
                "dest": "08 PAN Offset",
                "depth": 40,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "1/4 bar",
            "waveform": "Random S&H",
            "slew": 10,
            "targets": []
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 100,
          "pan": -1,
          "tilt": 0,
          "mute": false,
          "solo": true
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -2,
            "snap": 100,
            "depth": 50,
            "glide": 0,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/8",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "wave",
              "rate": 0.6,
              "depth": -0.39
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 152,
            "cutoffHigh": 1079,
            "resonance": 7.1,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/8",
              "steps": [
                1,
                0,
                0,
                1,
                0,
                1,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "mode": "highpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "silicon",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "drive": 15,
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -82,
            "panRight": 88,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/2",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.01,
              "depth": 0.25
            },
            "spread": 50
          },
          "delay": {
            "enabled": false,
            "time": "1/8",
            "feedback": 30,
            "mix": 0,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 2,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 0,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal"
            ],
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "arpeggiator": {
            "enabled": false,
            "direction": "alt",
            "division": "1/4",
            "steps": 8,
            "cascade": 15,
            "shimmer": 100,
            "timbre": 0,
            "mix": 38
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 7,
            "decay": 0.5508457406676333,
            "size": 39,
            "diffusion": 0,
            "lowCut": 318,
            "highDamp": 6900,
            "damping": 9500,
            "mix": 29,
            "enabled": true,
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/2",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.39,
              "depth": -0.72,
              "sync": true,
              "mode": "synced"
            },
            "modulation": 0,
            "irId": "observatory"
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": {
            "enabled": false
          },
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      }
    ]
  },
  "03-beat-juice": {
    "id": "03-beat-juice",
    "name": "Beat Juice",
    "globalTransport": {
      "bpm": 145,
      "totalBars": 1,
      "scale": "wholeTone",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 0,
      "lowMid": 0,
      "mid": 0,
      "air": 0,
      "lowHz": 120,
      "midLowHz": 500,
      "midHighHz": 2000,
      "airHz": 8000,
      "thresh": -20,
      "ratio": 2,
      "attack": 10,
      "release": 150,
      "makeup": 0,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1,
      "mono": 0,
      "push": 0,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 0
      },
      "masterLimiterMode": "clean"
    },
    "tracks": [
      {
        "id": 1,
        "name": "01 PULSE CLOCK",
        "toneIndex": 1,
        "toneName": "Dusty Rose",
        "color": "#d48b94",
        "dataType": "psr-vela",
        "archetype": "pulse-train",
        "periodMs": 89.3,
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "pulse-profile",
            "slew": 8,
            "polarity": "norm",
            "targets": [
              {
                "id": "t1_1",
                "dest": "09 RHYTHM Gate",
                "depth": 100,
                "muted": false
              },
              {
                "id": "t1_2",
                "dest": "06 OVD Drive",
                "depth": 65,
                "muted": false
              },
              {
                "id": "t1_3",
                "dest": "03 DYN Threshold",
                "depth": 75,
                "muted": false
              }
            ]
          },
          "lfo1": {
            "rate": "1 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": []
          },
          "lfo2": {
            "rate": "1/2 bar",
            "waveform": "Triangle",
            "polarity": "norm",
            "targets": []
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 100,
          "pan": 19,
          "tilt": 0,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 0,
            "snap": 0,
            "depth": 50,
            "glide": 0,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 65,
            "cutoffHigh": 828,
            "resonance": 6.2,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.74,
              "depth": 1
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "silicon",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "drive": 45,
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -50,
            "panRight": 50,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "spread": 50
          },
          "delay": {
            "enabled": false,
            "time": "1/8",
            "feedback": 30,
            "mix": 0,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 8,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 0,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal"
            ],
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "arpeggiator": {
            "enabled": false,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 100
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 12,
            "decay": 1.4,
            "size": 35,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 10,
            "enabled": false,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            },
            "modulation": 0,
            "irId": "observatory"
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": {
            "enabled": false
          },
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      },
      {
        "id": 2,
        "name": "02 SUB GRAVITY",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "gw-150914",
        "archetype": "event-sweep",
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "strain-amp",
            "slew": 40,
            "polarity": "norm",
            "targets": []
          },
          "lfo1": {
            "rate": "1 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "t2_1",
                "dest": "05 FLT Cutoff",
                "depth": 35,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "2 bars",
            "waveform": "Triangle",
            "polarity": "norm",
            "targets": []
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 36,
          "pan": -38,
          "tilt": 0,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 0,
            "snap": 100,
            "depth": 50,
            "glide": 45,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 222,
            "cutoffHigh": 899,
            "resonance": 3,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "mode": "highpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "silicon",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "drive": 15,
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -50,
            "panRight": 50,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "spread": 50
          },
          "delay": {
            "enabled": false,
            "time": "1/8",
            "feedback": 30,
            "mix": 0,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 2,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 0,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal"
            ],
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "arpeggiator": {
            "enabled": false,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 100
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 12,
            "decay": 1.4,
            "size": 35,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 0,
            "enabled": false,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            },
            "modulation": 0,
            "irId": "observatory"
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": {
            "enabled": false
          },
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      },
      {
        "id": 3,
        "name": "03 STELLAR PAD",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "exo-kepler186f",
        "archetype": "event-sweep",
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "flux-dip",
            "slew": 25,
            "polarity": "norm",
            "targets": []
          },
          "lfo1": {
            "rate": "1/2 bar",
            "waveform": "Triangle",
            "polarity": "norm",
            "targets": [
              {
                "id": "t3_1",
                "dest": "05 FLT Cutoff",
                "depth": 75,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "1 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "t3_2",
                "dest": "08 PAN Offset",
                "depth": 65,
                "muted": false
              }
            ]
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 22,
          "pan": 35,
          "tilt": 0,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 0,
            "depth": 50,
            "glide": 0,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 578,
            "cutoffHigh": 1515,
            "resonance": 4.1,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "synco",
              "stepDiv": "1/2",
              "steps": [
                1,
                0,
                0,
                1,
                0,
                1,
                1,
                0
              ],
              "contour": "wave",
              "rate": 0.35,
              "depth": 0.65
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": false,
            "mode": "silicon",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "drive": 15,
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -50,
            "panRight": 50,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "spread": 50
          },
          "delay": {
            "enabled": true,
            "time": "1/8D",
            "feedback": 35,
            "mix": 30,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 2,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 8,
            "grooveSeed": 3,
            "grooveSteps": [
              "accent",
              "rest",
              "normal",
              "ratchet",
              "accent",
              "normal",
              "accent",
              "accent"
            ],
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "grid": 24
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "down",
            "division": "1/8",
            "steps": 4,
            "cascade": 96,
            "shimmer": 35,
            "timbre": 100,
            "mix": 100
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 20,
            "decay": 2.4,
            "size": 65,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 45,
            "enabled": true,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            },
            "modulation": 0,
            "irId": "nebula"
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": {
            "enabled": false
          },
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      }
    ]
  },
  "04-beatbox-droids": {
    "id": "04-beatbox-droids",
    "name": "Beatbox Droids",
    "globalTransport": {
      "bpm": 110,
      "totalBars": 16,
      "scale": "dDorian",
      "masterVolume": 86
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 1.1,
      "lowMid": 1.6,
      "mid": 0,
      "air": 0,
      "lowHz": 61.88651590288718,
      "midLowHz": 506.7619996949755,
      "midHighHz": 2000,
      "airHz": 8000,
      "thresh": -20,
      "ratio": 2,
      "attack": 10,
      "release": 150,
      "makeup": 0,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1,
      "mono": 0,
      "push": 2.6100082397460938,
      "ceil": -2.453500900268555,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 0
      },
      "masterLimiterMode": "clean"
    },
    "tracks": [
      {
        "id": 1,
        "name": "COSMIC HIT",
        "toneIndex": 1,
        "toneName": "Dusty Rose",
        "color": "#d48b94",
        "dataType": "exo-hd209458b",
        "archetype": "event-sweep",
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "flux-dip",
            "slew": 45,
            "polarity": "norm",
            "targets": [
              {
                "id": "t1",
                "dest": "05 FLT Cutoff",
                "depth": 45,
                "muted": false
              },
              {
                "id": "t2",
                "dest": "04 RVB Space",
                "depth": 70,
                "muted": false
              }
            ]
          },
          "lfo1": {
            "rate": "1/2 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "l1",
                "dest": "08 PAN Offset",
                "depth": -30,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "1/8 bar",
            "waveform": "Random S&H",
            "slew": 15,
            "targets": []
          },
          "macro": {
            "cycle": "8 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 18,
          "pan": 26,
          "tilt": -67,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 1,
            "snap": 100,
            "depth": 49,
            "glide": 0,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.2,
              "depth": 0.65
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 2500,
            "cutoffHigh": 3400,
            "resonance": 1.5,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "overdrive": {
            "enabled": true,
            "mode": "silicon",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.45,
              "depth": 0.65
            },
            "drive": 25,
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -50,
            "panRight": 50,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "delay": {
            "enabled": false,
            "time": "1/4",
            "feedback": 12,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 4,
            "mix": 100,
            "shift": 0.75,
            "grooveLock": false,
            "grooveSlices": 8,
            "grooveSeed": 1,
            "grooveSteps": [
              "accent",
              "rest",
              "ratchet",
              "rest",
              "rest",
              "accent",
              "accent",
              "accent"
            ],
            "soundShaper": {
              "enabled": true,
              "preset": "offbeat",
              "stepDiv": "1/4",
              "steps": [
                0,
                1,
                0,
                1,
                0,
                1,
                0,
                1
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": -0.41
            },
            "grid": 16,
            "thresh": 38,
            "gate": 95,
            "depth": 51
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 100,
            "shimmer": 42,
            "timbre": 100,
            "mix": 12
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 90,
            "decay": 0.7962143411069945,
            "size": 10,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 18000,
            "damping": 9500,
            "mix": 60,
            "enabled": true,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            },
            "irId": "deep_space"
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 0
          },
          "invert": false,
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      },
      {
        "id": 2,
        "name": "Track 2",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "mag-sgr1806",
        "archetype": "pulse-train",
        "periodMs": 120,
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "pulse-profile",
            "slew": 12,
            "polarity": "norm",
            "targets": [
              {
                "id": "t1",
                "dest": "09 RHYTHM Gate",
                "depth": 80,
                "muted": false
              },
              {
                "id": "t2",
                "dest": "05 FLT Cutoff",
                "depth": 60,
                "muted": false
              }
            ]
          },
          "lfo1": {
            "rate": "1/8 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "l1",
                "dest": "08 PAN Offset",
                "depth": 40,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "1/4 bar",
            "waveform": "Random S&H",
            "slew": 10,
            "targets": []
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 100,
          "pan": -22,
          "tilt": 5,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 0,
            "snap": 0,
            "depth": 50,
            "glide": 0,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 274,
            "cutoffHigh": 1760,
            "resonance": 1.5,
            "pipSnap": true,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "wave",
              "rate": 1,
              "depth": 1
            },
            "mode": "highpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "octal",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.45,
              "depth": 0.65
            },
            "mix": 83
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -50,
            "panRight": 50,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "delay": {
            "enabled": false,
            "time": "1/8",
            "feedback": 30,
            "mix": 30,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 4,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 0,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal"
            ],
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "arpeggiator": {
            "enabled": false,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 100
          },
          "reverb": {
            "mode": "room",
            "preset": "Tight Studio Room",
            "preDelay": 6,
            "decay": 0.35,
            "size": 12,
            "diffusion": 25,
            "lowCut": 110,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 30,
            "enabled": true,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            }
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": {
            "enabled": false
          },
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      }
    ]
  },
  "05-black-star-shore": {
    "id": "05-black-star-shore",
    "name": "Black Star Shore",
    "globalTransport": {
      "bpm": 100,
      "totalBars": 8,
      "scale": "cMinorPent",
      "masterVolume": 80
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 2.6,
      "lowMid": 0,
      "mid": -0.9,
      "air": 0,
      "lowHz": 73.63219235200938,
      "midLowHz": 500,
      "midHighHz": 1488.4297407212423,
      "airHz": 8000,
      "thresh": -20,
      "ratio": 2,
      "attack": 10,
      "release": 150,
      "makeup": 0,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1,
      "mono": 0,
      "push": 0.08999862670898467,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 0
      },
      "masterLimiterMode": "clean"
    },
    "tracks": [
      {
        "id": 2,
        "name": "Track 2",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "gw-200115",
        "archetype": "event-sweep",
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "strain-amp",
            "slew": 20,
            "polarity": "norm",
            "targets": [
              {
                "id": "t1",
                "dest": "02 PIT Detune",
                "depth": 65,
                "muted": false
              },
              {
                "id": "t2",
                "dest": "06 OVD Drive",
                "depth": 50,
                "muted": false
              }
            ]
          },
          "lfo1": {
            "rate": "1 bar",
            "waveform": "Triangle",
            "polarity": "norm",
            "targets": []
          },
          "lfo2": {
            "rate": "1/4 bar",
            "waveform": "Noise",
            "slew": 5,
            "targets": []
          },
          "macro": {
            "cycle": "2 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 80,
          "pan": 21,
          "tilt": -55,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 0,
            "depth": 50,
            "glide": 0,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 75,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/8",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.2,
              "depth": 1
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 2500,
            "cutoffHigh": 3400,
            "resonance": 1.5,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "overdrive": {
            "enabled": false,
            "mode": "tube",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.45,
              "depth": 0.65
            },
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -50,
            "panRight": 50,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "delay": {
            "enabled": true,
            "time": "1/2",
            "feedback": 30,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/8",
              "steps": [
                1,
                0,
                0,
                1,
                0,
                1,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.72,
              "depth": 1
            }
          },
          "density": {
            "enabled": true,
            "rate": 4,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 8,
            "grooveSeed": 1,
            "grooveSteps": [
              "accent",
              "rest",
              "ratchet",
              "rest",
              "normal",
              "accent",
              "accent",
              "accent"
            ],
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/8",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.2,
              "depth": 1
            },
            "gate": 86,
            "depth": 33,
            "thresh": 46
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 35
          },
          "reverb": {
            "mode": "room",
            "preset": "Custom",
            "preDelay": 18,
            "decay": 4.79766583803898,
            "size": 19,
            "diffusion": 62,
            "lowCut": 90,
            "highDamp": 5000,
            "damping": 2800,
            "mix": 49,
            "enabled": true,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            }
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": {
            "enabled": false
          },
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      }
    ]
  },
  "06-celestial-bluebird": {
    "id": "06-celestial-bluebird",
    "name": "Celestial Bluebird",
    "globalTransport": {
      "bpm": 118,
      "totalBars": 16,
      "scale": "cMinorPent",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 1.3,
      "lowMid": 0.8,
      "mid": -1.3,
      "air": 0,
      "lowHz": 119.78121569433965,
      "midLowHz": 306.1508191007383,
      "midHighHz": 3142.3667545228523,
      "airHz": 8000,
      "thresh": -20,
      "ratio": 2,
      "attack": 10,
      "release": 150,
      "makeup": 0,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1,
      "mono": 0,
      "push": 0,
      "ceil": -0.3,
      "limiterMode": "brickwall",
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 0
      },
      "masterLimiterMode": "brickwall"
    },
    "tracks": [
      {
        "id": 3,
        "name": "03 STELLAR PAD",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "exo-kepler186f",
        "archetype": "event-sweep",
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "flux-dip",
            "slew": 25,
            "polarity": "norm",
            "targets": []
          },
          "lfo1": {
            "rate": "1/2 bar",
            "waveform": "Triangle",
            "polarity": "norm",
            "targets": [
              {
                "id": "t3_1",
                "dest": "05 FLT Cutoff",
                "depth": 75,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "1 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "t3_2",
                "dest": "08 PAN Offset",
                "depth": 65,
                "muted": false
              }
            ]
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 75,
          "pan": 0,
          "tilt": 0,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 0,
            "snap": 0,
            "depth": 50,
            "glide": 0,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/2",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "wave",
              "rate": 0.2,
              "depth": 0.65
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 650,
            "cutoffHigh": 3400,
            "resonance": 3.5,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "silicon",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "drive": 15,
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -50,
            "panRight": 50,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "spread": 50
          },
          "delay": {
            "enabled": true,
            "time": "1/8D",
            "feedback": 35,
            "mix": 48,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 2,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 0,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal"
            ],
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "grid": 8,
            "thresh": 18,
            "depth": 36,
            "gate": 65
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 68,
            "shimmer": 0,
            "timbre": 100,
            "mix": 78
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 20,
            "decay": 2.4,
            "size": 65,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 54,
            "enabled": true,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            },
            "modulation": 0,
            "irId": "nebula"
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": {
            "enabled": false
          },
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      }
    ]
  },
  "07-clopping-horse-pulsar": {
    "id": "07-clopping-horse-pulsar",
    "name": "Clopping Horse Pulsar",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 8,
      "scale": "cMinorPent",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 0,
      "lowMid": 0.8,
      "mid": 0,
      "air": 0,
      "lowHz": 119.78121569433965,
      "midLowHz": 306.1508191007383,
      "midHighHz": 3142.3667545228523,
      "airHz": 8000,
      "thresh": -20,
      "ratio": 2,
      "attack": 10,
      "release": 150,
      "makeup": 0,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1,
      "mono": 0,
      "push": 0,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 0
      },
      "masterLimiterMode": "clean"
    },
    "tracks": [
      {
        "id": 2,
        "name": "Track 2",
        "toneIndex": 4,
        "toneName": "Pale Sage",
        "color": "#98b68d",
        "dataType": "psr-vela",
        "archetype": "pulse-train",
        "periodMs": 89.3,
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "pulse-profile",
            "slew": 12,
            "polarity": "norm",
            "targets": [
              {
                "id": "t1",
                "dest": "09 RHYTHM Gate",
                "depth": 80,
                "muted": false
              },
              {
                "id": "t2",
                "dest": "05 FLT Cutoff",
                "depth": 60,
                "muted": false
              }
            ]
          },
          "lfo1": {
            "rate": "1/8 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "l1",
                "dest": "08 PAN Offset",
                "depth": 40,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "1/4 bar",
            "waveform": "Random S&H",
            "slew": 10,
            "targets": []
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 80,
          "pan": 0,
          "tilt": 0,
          "mute": false,
          "solo": true
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 0,
            "snap": 0,
            "depth": 50,
            "glide": 0,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 1948,
            "cutoffHigh": 5000,
            "resonance": 1.3,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "overdrive": {
            "enabled": false,
            "mode": "octal",
            "driveMin": 15,
            "driveMax": 85,
            "soundShaper": {
              "enabled": true,
              "preset": "free",
              "stepDiv": "1/8",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.45,
              "depth": 0.65
            },
            "mix": 50
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -50,
            "panRight": 50,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "delay": {
            "enabled": false,
            "time": "1/8",
            "feedback": 30,
            "mix": 30,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 4,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 0,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal"
            ],
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "arpeggiator": {
            "enabled": false,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 100
          },
          "reverb": {
            "mode": "room",
            "preset": "Tight Studio Room",
            "preDelay": 6,
            "decay": 0.35,
            "size": 12,
            "diffusion": 25,
            "lowCut": 110,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 30,
            "enabled": true,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            },
            "modulation": 0
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 20
          },
          "invert": {
            "enabled": false
          },
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      }
    ]
  },
  "08-cosmic-conga": {
    "id": "08-cosmic-conga",
    "name": "Cosmic Conga",
    "globalTransport": {
      "bpm": 100,
      "totalBars": 8,
      "scale": "cosmicPhrygian",
      "masterVolume": 84
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 0.5,
      "lowMid": 3.2,
      "mid": 1.7,
      "air": -2.2,
      "lowHz": 54.79817248561898,
      "midLowHz": 150,
      "midHighHz": 3548.8433519843857,
      "airHz": 10067.392906755711,
      "thresh": -8.250002861022956,
      "ratio": 10,
      "attack": 95.9139752292633,
      "release": 153.54998111724854,
      "makeup": 4.049993133544922,
      "scFilter": 100,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1.2300003051757813,
      "mono": 0,
      "push": 7.559994506835938,
      "ceil": -2.7779981994628913,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 123,
        "monoBass": 0
      },
      "masterLimiterMode": "clean"
    },
    "tracks": [
      {
        "id": 1,
        "name": "Track 1",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "mag-sgr1806",
        "archetype": "pulse-train",
        "periodMs": 120,
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "pulse-profile",
            "slew": 12,
            "polarity": "norm",
            "targets": [
              {
                "id": "t1",
                "dest": "09 RHYTHM Gate",
                "depth": 80,
                "muted": false
              },
              {
                "id": "t2",
                "dest": "05 FLT Cutoff",
                "depth": 60,
                "muted": false
              }
            ]
          },
          "lfo1": {
            "rate": "1/8 bar",
            "waveform": "Sine",
            "polarity": "norm",
            "targets": [
              {
                "id": "l1",
                "dest": "08 PAN Offset",
                "depth": 40,
                "muted": false
              }
            ]
          },
          "lfo2": {
            "rate": "1/4 bar",
            "waveform": "Random S&H",
            "slew": 10,
            "targets": []
          },
          "macro": {
            "cycle": "4 bars",
            "shape": "Ramp Up",
            "targets": []
          }
        },
        "mixer": {
          "volume": 85,
          "pan": 0,
          "tilt": 41,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 0,
            "snap": 0,
            "depth": 100,
            "glide": 0,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "free",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.6,
              "depth": 0.05
            }
          },
          "velocity": {
            "enabled": false,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10
          },
          "filter": {
            "enabled": true,
            "cutoff": 563,
            "cutoffHigh": 2328,
            "resonance": 3.5,
            "pipSnap": true,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0,
              "depth": 1
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "germanium",
            "driveMin": 11,
            "driveMax": 85,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            },
            "drive": 40,
            "mix": 26
          },
          "eq": {
            "enabled": false,
            "topology": "api",
            "low": 0,
            "lowMid": 0,
            "mid": 0,
            "highMid": 0,
            "high": 0
          },
          "pan": {
            "enabled": true,
            "panLeft": -100,
            "panRight": 100,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/2",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.2,
              "depth": 1
            },
            "spread": 50,
            "mode": "widen",
            "depth": 29
          },
          "delay": {
            "enabled": true,
            "time": "1/8D",
            "feedback": 50,
            "mix": 31,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 4,
            "mix": 100,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 2,
            "grooveSeed": 1,
            "grooveSteps": [
              "accent",
              "normal",
              "accent",
              "normal",
              "normal",
              "accent",
              "accent",
              "accent"
            ],
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
              "stepDiv": "1/2",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.4,
              "depth": 1
            },
            "grid": 4,
            "gate": 41,
            "thresh": 19,
            "depth": 12
          },
          "arpeggiator": {
            "enabled": false,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 100
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 4,
            "decay": 0.8,
            "size": 4,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 41,
            "enabled": true,
            "soundShaper": {
              "enabled": false,
              "preset": "4/4",
              "stepDiv": "1/4",
              "steps": [
                1,
                0,
                1,
                0,
                1,
                0,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 0.65,
              "sync": true,
              "mode": "synced"
            },
            "irId": "observatory",
            "irDamp": 8250,
            "irRev": 1794791631411,
            "irReverse": false,
            "reverse": false
          }
        },
        "dataSculpting": {
          "slew": {
            "enabled": true,
            "amount": 5
          },
          "invert": false,
          "timeStretch": {
            "enabled": false,
            "factor": 1
          }
        }
      }
    ]
  },
};
