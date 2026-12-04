// Factory C0 presets 17-24: normalized from Global Preset Candidates session files (generated).
export const SESSION_PRESETS_C = {
  "17-moon-dance-2": {
    "id": "17-moon-dance-2",
    "name": "Moon Dance 2",
    "globalTransport": {
      "bpm": 100,
      "totalBars": 16,
      "scale": "fLydian",
      "masterVolume": 80
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 2.6,
      "lowMid": 0,
      "mid": -0.9,
      "air": 4.4,
      "lowHz": 73.63219235200938,
      "midLowHz": 500,
      "midHighHz": 1488.4297407212423,
      "airHz": 3000,
      "thresh": -20,
      "ratio": 6,
      "attack": 31.478505716323856,
      "release": 693.1001510620117,
      "makeup": 0,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1.3199993133544923,
      "mono": 101.9999885559082,
      "push": 3.330007553100586,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 132,
        "monoBass": 101.9999885559082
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
        "dataType": "res-galilean",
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
          "volume": 11,
          "pan": 25,
          "tilt": -30,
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
            "cutoff": 1065,
            "cutoffHigh": 3400,
            "resonance": 2.1,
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
            "mix": 43,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 4,
            "grooveSeed": 5,
            "grooveSteps": [
              "accent",
              "normal",
              "rest",
              "normal",
              "accent",
              "normal",
              "accent",
              "normal"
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
              "rate": 0.4,
              "depth": 1
            },
            "gate": 37,
            "depth": 33,
            "thresh": 0,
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
      },
      {
        "id": 3,
        "name": "Track 3",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "res-galilean",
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
          "volume": 13,
          "pan": -30,
          "tilt": -28,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -2,
            "snap": 12,
            "depth": 76,
            "glide": 115,
            "glideMode": "glide",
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
              "depth": 0.39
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
            "cutoff": 295,
            "cutoffHigh": 553,
            "resonance": 1.5,
            "pipSnap": false,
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
            "panLeft": -100,
            "panRight": 39,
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
              "rate": 1,
              "depth": 1
            },
            "mode": "orbit"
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
            "mix": 43,
            "shift": 1,
            "grooveLock": false,
            "grooveSlices": 2,
            "grooveSeed": 7,
            "grooveSteps": [
              "accent",
              "normal",
              "normal",
              "accent",
              "normal",
              "normal",
              "accent",
              "normal"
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
              "rate": 0.8,
              "depth": 1
            },
            "gate": 11,
            "depth": 73,
            "thresh": 0,
            "grid": 2
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/4",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 9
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
  "18-one-track-cool-clack": {
    "id": "18-one-track-cool-clack",
    "name": "One Track Cool Clack",
    "globalTransport": {
      "bpm": 145,
      "totalBars": 8,
      "scale": "eMinor",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 5.3,
      "lowMid": -5.4,
      "mid": 0,
      "air": -0.7,
      "lowHz": 300,
      "midLowHz": 562.453170390141,
      "midHighHz": 1488.4297407212423,
      "airHz": 3000,
      "thresh": -20,
      "ratio": 2,
      "attack": 64.4454885673523,
      "release": 150,
      "makeup": 0,
      "scFilter": 20,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1.4,
      "mono": 30,
      "push": 3.869999313354492,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 140,
        "monoBass": 30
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
          "volume": 82,
          "pan": 0,
          "tilt": -10,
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
            "cutoff": 222,
            "cutoffHigh": 899,
            "resonance": 6.7,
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
            "enabled": true,
            "direction": "alt",
            "division": "1/2",
            "steps": 2,
            "cascade": 27,
            "shimmer": 0,
            "timbre": 100,
            "mix": 29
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
      }
    ]
  },
  "19-proton-drain-pipe": {
    "id": "19-proton-drain-pipe",
    "name": "Proton Drain Pipe",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 0.5,
      "scale": "cMinorPent",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 0.7,
      "lowMid": 1.2,
      "mid": -4.3,
      "air": 0,
      "lowHz": 102.43856764546068,
      "midLowHz": 515.6446546460629,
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
        "id": 1,
        "name": "01 CELESTIAL BIRD",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "sol-halloween03",
        "archetype": "event-sweep",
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
          "tilt": -49,
          "mute": false,
          "solo": false
        },
        "exciterMode": "chime",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 0,
            "depth": 80,
            "glide": 150,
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
              "rate": 0.4,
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
            "cutoff": 80,
            "cutoffHigh": 4042,
            "resonance": 5.8,
            "pipSnap": true,
            "mix": 52,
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
              "rate": 1,
              "depth": 1
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": false,
            "mode": "octal",
            "driveMin": 15,
            "driveMax": 85,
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
              "rate": 0.35,
              "depth": 1
            },
            "drive": 69,
            "mix": 43,
            "tone": 1900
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
            "enabled": false,
            "panLeft": -50,
            "panRight": 50,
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
              "rate": 0,
              "depth": -0.94
            },
            "spread": 50,
            "mode": "transit",
            "depth": 100,
            "offset": -75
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
            "mix": 46,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 4,
            "grooveSeed": 4,
            "grooveSteps": [
              "normal",
              "rest",
              "ratchet",
              "accent",
              "normal",
              "rest",
              "normal",
              "normal"
            ],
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
              "contour": "pluck",
              "rate": 0.2,
              "depth": 0.89
            },
            "thresh": 0,
            "grid": 8,
            "gate": 49
          },
          "arpeggiator": {
            "enabled": false,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 16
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
            "mix": 18,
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
  "20-rev-it-up": {
    "id": "20-rev-it-up",
    "name": "Rev it UP",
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
      "width": 1.55,
      "mono": 0,
      "push": 4.230000686645508,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 155,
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
        "dataType": "psr-crab",
        "archetype": "pulse-train",
        "periodMs": 33.5,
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
            "register": 1,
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
            "enabled": false,
            "cutoff": 271,
            "cutoffHigh": 1983,
            "resonance": 7.1,
            "pipSnap": true,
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
              "contour": "swell",
              "rate": 0.74,
              "depth": 1
            },
            "mode": "lowpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "klone",
            "driveMin": 15,
            "driveMax": 85,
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
              "rate": 0.35,
              "depth": 1
            },
            "drive": 69,
            "mix": 85,
            "tone": 1900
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
            "panLeft": -89,
            "panRight": 94,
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
              "rate": 0,
              "depth": -0.94
            },
            "spread": 50,
            "mode": "transit",
            "depth": 100,
            "offset": -75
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
            "enabled": false,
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
              "depth": 1
            },
            "thresh": 73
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
            "preDelay": 20,
            "decay": 2.4,
            "size": 65,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 18,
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
  "21-sirius-conversation": {
    "id": "21-sirius-conversation",
    "name": "Sirius Conversation",
    "globalTransport": {
      "bpm": 69,
      "totalBars": 1,
      "scale": "eMinor",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": -1.7,
      "lowMid": 0.2,
      "mid": 0,
      "air": 0,
      "lowHz": 56.736192095525375,
      "midLowHz": 657.6753860288094,
      "midHighHz": 2000,
      "airHz": 8000,
      "thresh": -9.749994277954102,
      "ratio": 2,
      "attack": 65.94399428367615,
      "release": 110.40003776550293,
      "makeup": 0,
      "scFilter": 100,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1.5100006103515624,
      "mono": 0,
      "push": 0,
      "ceil": -2.453500900268555,
      "limiterMode": "brickwall",
      "spatial": {
        "stereoWidth": 151,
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
          "volume": 70,
          "pan": 0,
          "tilt": -47,
          "mute": false,
          "solo": false
        },
        "exciterMode": "pulse",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 64,
            "depth": 23,
            "glide": 125,
            "glideMode": "glide",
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
                0,
                1,
                0,
                1,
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
            "cutoff": 281,
            "cutoffHigh": 5000,
            "resonance": 5.6,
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
              "contour": "swell",
              "rate": 0.35,
              "depth": 0.65
            },
            "mode": "lowpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "octal",
            "driveMin": 15,
            "driveMax": 70,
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
            "mix": 47,
            "tone": 450,
            "warmth": 17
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
            "panLeft": -63,
            "panRight": 19,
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
              "rate": 0.6,
              "depth": 1
            },
            "spread": 50,
            "mode": "data"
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
              "rate": 0.35,
              "depth": 0.69
            },
            "grid": 8,
            "thresh": 4,
            "depth": 8,
            "gate": 15
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/2",
            "steps": 6,
            "cascade": 51,
            "shimmer": 100,
            "timbre": 100,
            "mix": 39
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 9,
            "decay": 1.2619146889603867,
            "size": 52,
            "diffusion": 22,
            "lowCut": 150,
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
  "22-space-porch-banjo": {
    "id": "22-space-porch-banjo",
    "name": "Space Porch Banjo",
    "globalTransport": {
      "bpm": 118,
      "totalBars": 2,
      "scale": "eMinor",
      "masterVolume": 85
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 0,
      "lowMid": 0,
      "mid": 3,
      "air": 0,
      "lowHz": 120,
      "midLowHz": 500,
      "midHighHz": 3870.9956101681764,
      "airHz": 8000,
      "thresh": -13.499994277954102,
      "ratio": 4,
      "attack": 82.92697332382203,
      "release": 60.90003776550292,
      "makeup": 0,
      "scFilter": 60,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1.2,
      "mono": 0,
      "push": 1.530010986328125,
      "ceil": -2.453500900268555,
      "limiterMode": "brickwall",
      "spatial": {
        "stereoWidth": 120,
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
          "volume": 75,
          "pan": 0,
          "tilt": 20,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 100,
            "depth": 50,
            "glide": 0,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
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
              "contour": "pluck",
              "rate": 0.4,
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
            "cutoff": 313,
            "cutoffHigh": 3400,
            "resonance": 5.3,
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
            "mode": "germanium",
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
            "mix": 71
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
            "spread": 50,
            "mode": "orbit"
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
              "rate": 0.35,
              "depth": 0.69
            },
            "grid": 8,
            "thresh": 18,
            "depth": 8,
            "gate": 41
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "alt",
            "division": "1/16",
            "steps": 6,
            "cascade": 0,
            "shimmer": 97,
            "timbre": 72,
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
  "23-stygian-phrygian-3": {
    "id": "23-stygian-phrygian-3",
    "name": "Stygian Phrygian 3",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 0.5,
      "scale": "cosmicPhrygian",
      "masterVolume": 85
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
      "thresh": -28.750009536743164,
      "ratio": 2,
      "attack": 83.92599618911743,
      "release": 150,
      "makeup": 0,
      "scFilter": 60,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 2,
      "mono": 0,
      "push": 7.380007553100587,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 200,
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
        "dataType": "cosmo-cmb",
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
          "volume": 99,
          "pan": 0,
          "tilt": 10,
          "mute": false,
          "solo": false
        },
        "exciterMode": "pulse",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 0,
            "depth": 20,
            "glide": 150,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 35,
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
              "rate": 0.4,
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
            "cutoff": 80,
            "cutoffHigh": 4042,
            "resonance": 5.8,
            "pipSnap": true,
            "mix": 52,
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
              "rate": 1,
              "depth": 1
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": false,
            "mode": "octal",
            "driveMin": 15,
            "driveMax": 85,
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
              "rate": 0.35,
              "depth": 1
            },
            "drive": 69,
            "mix": 43,
            "tone": 1900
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
            "mix": 85,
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
              "rate": 0,
              "depth": -0.94
            },
            "spread": 50,
            "mode": "data",
            "depth": 100,
            "offset": -75
          },
          "delay": {
            "enabled": true,
            "time": "1/8D",
            "feedback": 26,
            "mix": 29,
            "soundShaper": {
              "enabled": true,
              "preset": "synco",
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
              "contour": "wave",
              "rate": 0.88,
              "depth": 0.66
            }
          },
          "density": {
            "enabled": true,
            "rate": 2,
            "mix": 39,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 4,
            "grooveSeed": 4,
            "grooveSteps": [
              "accent",
              "rest",
              "ratchet",
              "accent",
              "normal",
              "rest",
              "accent",
              "normal"
            ],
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
              "rate": 0.2,
              "depth": 1
            },
            "thresh": 0,
            "grid": 8,
            "gate": 56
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
            "preDelay": 20,
            "decay": 2.4,
            "size": 65,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 18,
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
      },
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
          "volume": 10,
          "pan": -43,
          "tilt": -31,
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
            "cutoffHigh": 568,
            "resonance": 1.9,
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
              "rate": 1,
              "depth": 1
            },
            "mode": "lowpass"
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
              "rate": 0.35,
              "depth": 0.65
            },
            "grid": 2,
            "gate": 10,
            "depth": 100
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
      },
      {
        "id": 3,
        "name": "Track 3",
        "toneIndex": 5,
        "toneName": "Soft Seafoam",
        "color": "#78b8a7",
        "dataType": "gw-150914",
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
          "volume": 9,
          "pan": 50,
          "tilt": -14,
          "mute": false,
          "solo": false
        },
        "exciterMode": "pulse",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 1,
            "snap": 100,
            "depth": 100,
            "glide": 200,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 69,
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
            "cutoff": 705,
            "cutoffHigh": 3400,
            "resonance": 1.5,
            "pipSnap": false,
            "mix": 51,
            "soundShaper": {
              "enabled": true,
              "preset": "synco",
              "stepDiv": "1/8",
              "steps": [
                1,
                1,
                0,
                1,
                0,
                1,
                1,
                0
              ],
              "contour": "pluck",
              "rate": 0.35,
              "depth": 1
            }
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
            "mix": 100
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
              "preset": "offbeat",
              "stepDiv": "1/8",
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
              "depth": 0.65
            }
          },
          "density": {
            "enabled": true,
            "rate": 4,
            "mix": 100,
            "shift": 0.5,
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
            "gate": 10,
            "thresh": 0
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/4",
            "steps": 6,
            "cascade": 35,
            "shimmer": 49,
            "timbre": 100,
            "mix": 9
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
  "24-warp-drive-beat": {
    "id": "24-warp-drive-beat",
    "name": "Warp Drive Beat",
    "globalTransport": {
      "bpm": 72,
      "totalBars": 4,
      "scale": "fLydian",
      "masterVolume": 76
    },
    "masterBus": {
      "eqEnabled": true,
      "compEnabled": true,
      "sub": 20,
      "low": 1.6,
      "lowMid": 0,
      "mid": -0.9,
      "air": 0,
      "lowHz": 77.57280064787237,
      "midLowHz": 500,
      "midHighHz": 1488.4297407212423,
      "airHz": 8000,
      "thresh": -18.25000762939453,
      "ratio": 2,
      "attack": 85.42450190544129,
      "release": 150,
      "makeup": 0,
      "scFilter": 60,
      "spatialEnabled": true,
      "limiterEnabled": true,
      "width": 1.3,
      "mono": 0,
      "push": 2.880000686645508,
      "ceil": -0.3,
      "limiterMode": "clean",
      "spatial": {
        "stereoWidth": 130,
        "monoBass": 0
      },
      "masterLimiterMode": "clean"
    },
    "tracks": [
      {
        "id": 1,
        "name": "HELIO DRIFT",
        "toneIndex": 1,
        "toneName": "Dusty Rose",
        "color": "#d48b94",
        "dataType": "sol-voyager-hp",
        "archetype": "event-sweep",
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
          "volume": 88,
          "pan": 0,
          "tilt": -55,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -2,
            "snap": 100,
            "depth": 50,
            "glide": 200,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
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
            },
            "spread": 70,
            "mode": "orbit",
            "depth": 60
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
            "shift": 2,
            "grooveLock": false,
            "grooveSlices": 8,
            "grooveSeed": 1,
            "grooveSteps": [
              "accent",
              "rest",
              "ratchet",
              "normal",
              "normal",
              "accent",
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
            "gate": 10,
            "thresh": 0,
            "grid": 4
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "alt",
            "division": "1/16",
            "steps": 5,
            "cascade": 100,
            "shimmer": 25,
            "timbre": 48,
            "mix": 2
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 25,
            "decay": 0.2404528869234826,
            "size": 3,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 71,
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
        "name": "CMB BED",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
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
          "volume": 60,
          "pan": 38,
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
            "depth": 82,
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
            "cutoff": 1200,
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
            },
            "mode": "lowpass"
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
            "shift": 0.5,
            "grooveLock": false,
            "grooveSlices": 2,
            "grooveSeed": 2,
            "grooveSteps": [
              "accent",
              "normal",
              "ratchet",
              "normal",
              "accent",
              "normal",
              "ratchet",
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
            },
            "thresh": 0,
            "grid": 4,
            "gate": 10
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
            "preDelay": 144,
            "decay": 0.9141763792297501,
            "size": 93,
            "diffusion": 79,
            "lowCut": 150,
            "highDamp": 18000,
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
      },
      {
        "id": 3,
        "name": "SATURN SHIMMER",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "res-saturn-f",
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
          "volume": 31,
          "pan": 0,
          "tilt": -48,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 100,
            "depth": 57,
            "glide": 10,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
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
              "contour": "pluck",
              "rate": 1,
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
            "cutoff": 1007,
            "cutoffHigh": 3400,
            "resonance": 7,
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
            "panLeft": -100,
            "panRight": 100,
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
          "delay": {
            "enabled": true,
            "time": "1/4",
            "feedback": 45,
            "mix": 35,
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
            "preset": "Bright Vocal Plate",
            "preDelay": 24,
            "decay": 2.4,
            "size": 58,
            "diffusion": 92,
            "lowCut": 160,
            "highDamp": 14500,
            "damping": 14500,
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
};
