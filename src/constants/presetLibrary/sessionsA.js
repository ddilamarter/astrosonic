// Factory C0 presets 01-09: converted from "12-7 preset candidates" .astrosonic sessions (embeddedAssets stripped).
// Track registry fields (datapoints / provenance / archetype) are regenerated on hydration.
export const SESSION_PRESETS_A = {
  "01-battlefield-crackle": {
    "id": "01-battlefield-crackle",
    "name": "01 Battlefield Crackle",
    "globalTransport": {
      "bpm": 110,
      "totalBars": 16,
      "scale": "aMinor",
      "masterVolume": 80
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 123,
        "monoBass": 0
      },
      "masterLimiterMode": "warm",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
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
        "thresh": -36.000008583068855,
        "ratio": 6,
        "attack": 95.9139752292633,
        "release": 59.50009441375732,
        "makeup": 6.929990386962891,
        "scFilter": 100,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1.2300003051757813,
        "mono": 0,
        "push": 6.119989013671876,
        "ceil": -2.571499099731446,
        "limiterMode": "warm"
      }
    },
    "tracks": [
      {
        "id": 1,
        "name": "Track 1",
        "toneIndex": 1,
        "toneName": "Dusty Rose",
        "color": "#d48b94",
        "dataType": "psr-vela",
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
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -2,
            "snap": 100,
            "depth": 87,
            "glide": 140,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "synco",
              "stepDiv": "1/4",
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
              "rate": 0.44,
              "depth": 0.9
            }
          },
          "velocity": {
            "enabled": true,
            "mode": "expander",
            "floor": 0,
            "depth": 100,
            "drive": 0,
            "smooth": 10,
            "sensitivity": 80
          },
          "filter": {
            "enabled": true,
            "cutoff": 136,
            "cutoffHigh": 1760,
            "resonance": 2.7,
            "pipSnap": false,
            "mix": 58,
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
              "rate": 0.6,
              "depth": 0.26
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
              "rate": 0.45,
              "depth": 0.65
            },
            "drive": 71,
            "mix": 95,
            "warmth": 19,
            "tone": 850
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
            "panLeft": -83,
            "panRight": 92,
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
            "feedback": 36,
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
            "depth": 80,
            "thresh": 9,
            "gate": 75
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
            "preDelay": 7,
            "decay": 1.3836619418378728,
            "size": 49,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 70,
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
    ],
    "selectedTrackId": 1,
    "visualizerSource": "track"
  },
  "02-beat-juice": {
    "id": "02-beat-juice",
    "name": "02 Beat Juice",
    "globalTransport": {
      "bpm": 115,
      "totalBars": 1,
      "scale": "wholeTone",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 151,
        "monoBass": 151.4999771118164
      },
      "masterLimiterMode": "warm",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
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
        "thresh": -20.500020980834964,
        "ratio": 2,
        "attack": 10,
        "release": 150,
        "makeup": 0,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1.5099994659423828,
        "mono": 151.4999771118164,
        "push": 0,
        "ceil": -1.6569950485229494,
        "limiterMode": "warm"
      }
    },
    "tracks": [
      {
        "id": 1,
        "name": "01 PULSE CLOCK",
        "toneIndex": 1,
        "toneName": "Dusty Rose",
        "color": "#d48b94",
        "dataType": "psr-vela",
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
          "volume": 88,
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
          "volume": 53,
          "pan": -38,
          "tilt": 0,
          "mute": false,
          "solo": false
        },
        "exciterMode": "pulse",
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
              "rate": 0.35,
              "depth": 0.65
            },
            "drive": 15,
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
            "enabled": false,
            "panLeft": -50,
            "panRight": 90,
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
          "tilt": 12,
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "03-beatbox-droids": {
    "id": "03-beatbox-droids",
    "name": "03 Beatbox Droids",
    "globalTransport": {
      "bpm": 110,
      "totalBars": 16,
      "scale": "dDorian",
      "masterVolume": 86
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 94.4999885559082
      },
      "masterLimiterMode": "clean",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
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
        "mono": 94.4999885559082,
        "push": 5.490008926391602,
        "ceil": -2.453500900268555,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 1,
        "name": "COSMIC HIT",
        "toneIndex": 1,
        "toneName": "Dusty Rose",
        "color": "#d48b94",
        "dataType": "exo-hd209458b",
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
            "preDelay": 44,
            "decay": 0.3475601657498751,
            "size": 10,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 18000,
            "damping": 9500,
            "mix": 72,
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
        "exciterMode": "shard",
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
            "panLeft": -69,
            "panRight": 60,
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
              "depth": 0.87,
              "phraseSync": false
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
            "grooveSlices": 4,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "accent",
              "normal",
              "normal",
              "accent",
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
              "depth": 0.84,
              "phraseSync": false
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
            "mix": 69,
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
    ],
    "selectedTrackId": 1,
    "visualizerSource": "track"
  },
  "04-black-star-shore": {
    "id": "04-black-star-shore",
    "name": "04 Black Star Shore",
    "globalTransport": {
      "bpm": 100,
      "totalBars": 8,
      "scale": "cMinorPent",
      "masterVolume": 80
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 146.9999885559082
      },
      "masterLimiterMode": "clean",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
        "eqEnabled": true,
        "compEnabled": true,
        "sub": 20,
        "low": -2.6,
        "lowMid": 3.1,
        "mid": 1.1,
        "air": 0,
        "lowHz": 65.19852536748546,
        "midLowHz": 533.881201726346,
        "midHighHz": 2107.0349305104037,
        "airHz": 8000,
        "thresh": -10.500001907348633,
        "ratio": 2,
        "attack": 10,
        "release": 150,
        "makeup": 0,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1,
        "mono": 146.9999885559082,
        "push": 0,
        "ceil": -0.3,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 2,
        "name": "Track 2",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "gw-200115",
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
            "panLeft": -43,
            "panRight": 42,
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
              "depth": 0.79,
              "phraseSync": false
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "05-celestial-bluebird": {
    "id": "05-celestial-bluebird",
    "name": "05 Celestial Bluebird",
    "globalTransport": {
      "bpm": 118,
      "totalBars": 16,
      "scale": "cMinorPent",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 132.00010299682617
      },
      "masterLimiterMode": "brickwall",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
        "eqEnabled": true,
        "compEnabled": true,
        "sub": 20,
        "low": -2.2,
        "lowMid": 2.3,
        "mid": -1.3,
        "air": 0,
        "lowHz": 198.2696228337468,
        "midLowHz": 1000,
        "midHighHz": 3142.3667545228523,
        "airHz": 8000,
        "thresh": -23.750000000000004,
        "ratio": 2,
        "attack": 10,
        "release": 150,
        "makeup": 0,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1,
        "mono": 132.00010299682617,
        "push": 3.959997940063477,
        "ceil": -0.3,
        "limiterMode": "brickwall"
      }
    },
    "tracks": [
      {
        "id": 3,
        "name": "03 STELLAR PAD",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "exo-kepler186f",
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
            "cutoff": 565,
            "cutoffHigh": 5000,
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
            "mix": 62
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
            "panLeft": -85,
            "panRight": 86,
            "mix": 100,
            "soundShaper": {
              "enabled": true,
              "preset": "4/4",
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
              "rate": 0.35,
              "depth": 0.65,
              "phraseSync": false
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
            "shimmer": 51,
            "timbre": 100,
            "mix": 62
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
    ],
    "selectedTrackId": 3,
    "visualizerSource": "track"
  },
  "06-clop-horse-clop": {
    "id": "06-clop-horse-clop",
    "name": "06 Clop Horse Clop",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 8,
      "scale": "cMinorPent",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 151.50009155273438
      },
      "masterLimiterMode": "clean",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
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
        "thresh": -25.249996185302734,
        "ratio": 2,
        "attack": 10,
        "release": 150,
        "makeup": 0,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1,
        "mono": 151.50009155273438,
        "push": 1.7100013732910158,
        "ceil": -0.3,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 2,
        "name": "Track 2",
        "toneIndex": 4,
        "toneName": "Pale Sage",
        "color": "#98b68d",
        "dataType": "psr-vela",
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
            "panLeft": -88,
            "panRight": 84,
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
            "mix": 64,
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "07-cosmic-congas": {
    "id": "07-cosmic-congas",
    "name": "07 Cosmic Congas",
    "globalTransport": {
      "bpm": 100,
      "totalBars": 8,
      "scale": "cosmicPhrygian",
      "masterVolume": 84
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 123,
        "monoBass": 0
      },
      "masterLimiterMode": "clean",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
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
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 1,
        "name": "Track 1",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "mag-sgr1806",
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
            "register": -1,
            "snap": 0,
            "depth": 18,
            "glide": 140,
            "glideMode": "glide",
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
            "mode": "octal",
            "driveMin": 11,
            "driveMax": 85,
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
              "rate": 0.8,
              "depth": 1,
              "phraseSync": false
            },
            "drive": 40,
            "mix": 26,
            "warmth": 20,
            "tone": 600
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
              "depth": 1,
              "phraseSync": false
            },
            "spread": 50,
            "mode": "orbit",
            "depth": 29
          },
          "delay": {
            "enabled": true,
            "time": "1/8D",
            "feedback": 65,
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
              "rate": 0.7,
              "depth": -1,
              "phraseSync": false
            },
            "grid": 4,
            "gate": 14,
            "thresh": 67,
            "depth": 56
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "alt",
            "division": "1/8",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 100,
            "mix": 17
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 4,
            "decay": 0.2296307242993766,
            "size": 42,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 69,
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
    ],
    "selectedTrackId": 1,
    "visualizerSource": "track"
  },
  "08-eight-of-hearts": {
    "id": "08-eight-of-hearts",
    "name": "08 Eight of Hearts",
    "globalTransport": {
      "bpm": 72,
      "totalBars": 4,
      "scale": "fLydian",
      "masterVolume": 76
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 130,
        "monoBass": 0
      },
      "masterLimiterMode": "clean",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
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
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 1,
        "name": "HELIO DRIFT",
        "toneIndex": 1,
        "toneName": "Dusty Rose",
        "color": "#d48b94",
        "dataType": "sol-voyager-hp",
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
          "volume": 66,
          "pan": 38,
          "tilt": -26,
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
            "grooveSlices": 8,
            "grooveSeed": 2,
            "grooveSteps": [
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "rest",
              "rest",
              "rest"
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
              "rest",
              "normal",
              "normal",
              "rest",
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
            },
            "grid": 8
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "09-extensively-pensive": {
    "id": "09-extensively-pensive",
    "name": "09 Extensively Pensive",
    "globalTransport": {
      "bpm": 100,
      "totalBars": 8,
      "scale": "cosmicPhrygian",
      "masterVolume": 80
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 0
      },
      "masterLimiterMode": "clean",
      "eq": {
        "enabled": true,
        "topology": "api",
        "bands": [
          0,
          0,
          0,
          0,
          0
        ]
      },
      "console": {
        "eqEnabled": true,
        "compEnabled": true,
        "sub": 20,
        "low": 2.6,
        "lowMid": 1.4,
        "mid": -0.9,
        "air": 2.4,
        "lowHz": 73.63219235200938,
        "midLowHz": 223.91652148217662,
        "midHighHz": 1488.4297407212423,
        "airHz": 4007.899179431115,
        "thresh": -38.24999809265137,
        "ratio": 4,
        "attack": 62.94700190544129,
        "release": 693.1001510620117,
        "makeup": 4.949996566772462,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1,
        "mono": 0,
        "push": 8.730014419555664,
        "ceil": -0.8604981994628904,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 2,
        "name": "Track 2",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "sol-parker-sw",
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
          "tilt": 24,
          "mute": false,
          "solo": false
        },
        "exciterMode": "contour",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -2,
            "snap": 100,
            "depth": 40,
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
            "cutoff": 124,
            "cutoffHigh": 5000,
            "resonance": 8.9,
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
              "contour": "wave",
              "rate": 0,
              "depth": 0.06,
              "phraseSync": false
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "octal",
            "driveMin": 15,
            "driveMax": 85,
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
              "rate": 0.45,
              "depth": 0.65
            },
            "tone": 1800,
            "warmth": 17,
            "mix": 41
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
              "rate": 0,
              "depth": 0.61
            },
            "mode": "widen"
          },
          "delay": {
            "enabled": true,
            "time": "1/8D",
            "feedback": 0,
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
              "rate": 0.4,
              "depth": 1
            }
          },
          "density": {
            "enabled": true,
            "rate": 4,
            "mix": 100,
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
              "rate": 0.6,
              "depth": 0.2,
              "phraseSync": false
            },
            "gate": 20,
            "depth": 25,
            "thresh": 0,
            "grid": 24
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 19
          },
          "reverb": {
            "mode": "room",
            "preset": "Custom",
            "preDelay": 25,
            "decay": 6.622622429651823,
            "size": 92,
            "diffusion": 66,
            "lowCut": 120,
            "highDamp": 3500,
            "damping": 1800,
            "mix": 67,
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  }
};
