// Factory C0 presets 10-18: converted from "12-7 preset candidates" .astrosonic sessions (embeddedAssets stripped).
// Track registry fields (datapoints / provenance / archetype) are regenerated on hydration.
export const SESSION_PRESETS_B = {
  "10-galactic-whalesong": {
    "id": "10-galactic-whalesong",
    "name": "10 Galactic Whalesong",
    "globalTransport": {
      "bpm": 40,
      "totalBars": 16,
      "scale": "aMinor",
      "masterVolume": 31
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 139.50010299682617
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
        "low": 3,
        "lowMid": 0,
        "mid": -6,
        "air": -4.1,
        "lowHz": 98.93942634649278,
        "midLowHz": 500,
        "midHighHz": 4000,
        "airHz": 11568.967665479298,
        "thresh": -14.499998092651367,
        "ratio": 4,
        "attack": 75.93400381088256,
        "release": 75.75,
        "makeup": 2.7899986267089845,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1,
        "mono": 139.50010299682617,
        "push": 5,
        "ceil": -0.3,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 1,
        "name": "01 CELESTIAL BIRD",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "cosmo-m31-hi",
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
            "snap": 10,
            "depth": 19,
            "glide": 145,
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
              "rate": 0,
              "depth": 1,
              "phraseSync": false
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
            "cutoff": 110,
            "cutoffHigh": 1983,
            "resonance": 4.7,
            "pipSnap": false,
            "mix": 100,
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
              "depth": 0.41,
              "phraseSync": false
            },
            "mode": "lowpass"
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
            "panLeft": -61,
            "panRight": 65,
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
              "depth": 0.9,
              "phraseSync": false
            },
            "mode": "orbit"
          },
          "delay": {
            "enabled": true,
            "time": "1/2",
            "feedback": 65,
            "mix": 15,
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
            "mix": 43,
            "shift": 0,
            "grooveLock": false,
            "grooveSlices": 0,
            "grooveSeed": 0,
            "grooveSteps": [
              "normal",
              "accent",
              "normal",
              "accent",
              "rest",
              "rest",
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
              "rate": 0.2,
              "depth": -0.75,
              "phraseSync": false
            },
            "thresh": 0,
            "depth": 16,
            "gate": 95,
            "grid": 2
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/2",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 100,
            "mix": 12
          },
          "reverb": {
            "mode": "conv",
            "preset": "Infinite Ambient Cloud",
            "preDelay": 45,
            "decay": 12.5,
            "size": 96,
            "diffusion": 98,
            "lowCut": 120,
            "highDamp": 1800,
            "damping": 1800,
            "mix": 51,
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
    ],
    "selectedTrackId": 1,
    "visualizerSource": "track"
  },
  "11-hot-stars-burn-feet": {
    "id": "11-hot-stars-burn-feet",
    "name": "11 Hot Stars Burn Feet",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 2,
      "scale": "cosmicPhrygian",
      "masterVolume": 57
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 200,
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
        "low": 1.7,
        "lowMid": 1.4,
        "mid": 0,
        "air": 0,
        "lowHz": 61.88651590288718,
        "midLowHz": 223.91652148217662,
        "midHighHz": 1488.4297407212423,
        "airHz": 4007.899179431115,
        "thresh": -20,
        "ratio": 2,
        "attack": 10,
        "release": 150,
        "makeup": 0,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 2,
        "mono": 0,
        "push": 0.9,
        "ceil": -0.3,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 1,
        "name": "01 CELESTIAL BIRD",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "gw-200115",
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "strain-amp",
            "slew": 19,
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
          "volume": 21,
          "pan": 10,
          "tilt": 37,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": false,
            "register": -1,
            "snap": 26,
            "depth": 50,
            "glide": 0,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 41,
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
            "mix": 52,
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
              "contour": "swell",
              "rate": 0.74,
              "depth": 1
            },
            "mode": "highpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "germanium",
            "driveMin": 15,
            "driveMax": 85,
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
              "contour": "swell",
              "rate": 0.35,
              "depth": 0.65
            },
            "mix": 100,
            "warmth": 18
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
              "depth": 0.57
            },
            "mode": "orbit"
          },
          "delay": {
            "enabled": false,
            "time": "1/2",
            "feedback": 35,
            "mix": 11,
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
              "contour": "swell",
              "rate": 0.28,
              "depth": 1
            },
            "thresh": 73,
            "grid": 4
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
            "preDelay": 25,
            "decay": 12.5,
            "size": 96,
            "diffusion": 98,
            "lowCut": 120,
            "highDamp": 1800,
            "damping": 1800,
            "mix": 26,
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
            "modulation": 78,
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
        "name": "PSR",
        "toneIndex": 4,
        "toneName": "Pale Sage",
        "color": "#98b68d",
        "dataType": "cosmo-cmb",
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
            "snap": 0,
            "depth": 50,
            "glide": 135,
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
            "mix": 79,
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
            },
            "thresh": 0,
            "grid": 4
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
            "preset": "Warm Chamber",
            "preDelay": 18,
            "decay": 1.65,
            "size": 46,
            "diffusion": 62,
            "lowCut": 90,
            "highDamp": 2800,
            "damping": 2800,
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
            "modulation": 18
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
        "dataType": "cosmo-cmb",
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
              },
              {
                "id": "n1",
                "dest": "04 RVB Space",
                "depth": 0,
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
          "volume": 44,
          "pan": 0,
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
            "depth": 100,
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
            "enabled": false,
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
            "mix": 64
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
            },
            "thresh": 0,
            "gate": 17,
            "depth": 14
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "12-huber-grind": {
    "id": "12-huber-grind",
    "name": "12 Huber Grind",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 2,
      "scale": "cMinorPent",
      "masterVolume": 57
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 144,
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
        "low": 4.1,
        "lowMid": 0,
        "mid": 2.9,
        "air": 0,
        "lowHz": 54.79817248561898,
        "midLowHz": 500,
        "midHighHz": 1801.9656839285049,
        "airHz": 8000,
        "thresh": -20,
        "ratio": 2,
        "attack": 10,
        "release": 150,
        "makeup": 0,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1.4400001525878907,
        "mono": 0,
        "push": 4.230000686645508,
        "ceil": -0.3,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 1,
        "name": "01 CELESTIAL BIRD",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
        "dataType": "gw-200115",
        "modulationMatrix": {
          "telemetry": {
            "vectorId": "strain-amp",
            "slew": 19,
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
          "volume": 28,
          "pan": 39,
          "tilt": -9,
          "mute": false,
          "solo": false
        },
        "exciterMode": "pulse",
        "mappingModules": {
          "pitch": {
            "enabled": false,
            "register": -1,
            "snap": 26,
            "depth": 50,
            "glide": 0,
            "glideMode": "glide",
            "coarse": 0,
            "fine": 0,
            "mix": 41,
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
            "mix": 52,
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
              "contour": "swell",
              "rate": 0.74,
              "depth": 1
            },
            "mode": "highpass"
          },
          "overdrive": {
            "enabled": true,
            "mode": "germanium",
            "driveMin": 15,
            "driveMax": 85,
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
              "contour": "swell",
              "rate": 0.35,
              "depth": 0.65
            },
            "mix": 100,
            "warmth": 18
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
              "depth": 0.57
            },
            "mode": "orbit"
          },
          "delay": {
            "enabled": false,
            "time": "1/2",
            "feedback": 35,
            "mix": 11,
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
              "contour": "swell",
              "rate": 0.28,
              "depth": 1
            },
            "thresh": 73,
            "grid": 4
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "alt",
            "division": "1/16",
            "steps": 4,
            "cascade": 72,
            "shimmer": 100,
            "timbre": 85,
            "mix": 8
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 25,
            "decay": 12.5,
            "size": 96,
            "diffusion": 98,
            "lowCut": 120,
            "highDamp": 1800,
            "damping": 1800,
            "mix": 26,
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
            "modulation": 78,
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
        "name": "PSR",
        "toneIndex": 4,
        "toneName": "Pale Sage",
        "color": "#98b68d",
        "dataType": "cosmo-cmb",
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
            "snap": 0,
            "depth": 50,
            "glide": 135,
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
            "enabled": false,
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
            "enabled": true,
            "direction": "alt",
            "division": "1/32",
            "steps": 5,
            "cascade": 72,
            "shimmer": 100,
            "timbre": 100,
            "mix": 18
          },
          "reverb": {
            "mode": "room",
            "preset": "Warm Chamber",
            "preDelay": 18,
            "decay": 1.65,
            "size": 46,
            "diffusion": 62,
            "lowCut": 90,
            "highDamp": 2800,
            "damping": 2800,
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
            "modulation": 18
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
        "dataType": "cosmo-cmb",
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
              },
              {
                "id": "n1",
                "dest": "04 RVB Space",
                "depth": 0,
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
          "volume": 73,
          "pan": -38,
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
            "depth": 100,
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
            "enabled": false,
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
            "mix": 64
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
            "grooveSlices": 8,
            "grooveSeed": 1,
            "grooveSteps": [
              "accent",
              "ratchet",
              "ratchet",
              "ratchet",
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
            "thresh": 0,
            "gate": 87,
            "depth": 25
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 100,
            "timbre": 100,
            "mix": 30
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "13-hypno-planet": {
    "id": "13-hypno-planet",
    "name": "13 Hypno Planet",
    "globalTransport": {
      "bpm": 83,
      "totalBars": 4,
      "scale": "cMinorPent",
      "masterVolume": 80
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 131,
        "monoBass": 300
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
        "low": 1.7,
        "lowMid": -2.4,
        "mid": 1.9,
        "air": 1.4,
        "lowHz": 66.34134192537194,
        "midLowHz": 150,
        "midHighHz": 1680.9635548274796,
        "airHz": 6407.522541578302,
        "thresh": -26.499996185302734,
        "ratio": 2,
        "attack": 68.94099618911743,
        "release": 75.75,
        "makeup": 4.5,
        "scFilter": 60,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1.3099998474121093,
        "mono": 300,
        "push": 0,
        "ceil": -0.3,
        "limiterMode": "clean"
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
          "volume": 24,
          "pan": -35,
          "tilt": -28,
          "mute": false,
          "solo": false
        },
        "exciterMode": "shard",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": 2,
            "snap": 100,
            "depth": 100,
            "glide": 0,
            "glideMode": "step",
            "coarse": 0,
            "fine": 0,
            "mix": 44,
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
            "cutoff": 320,
            "cutoffHigh": 1603,
            "resonance": 9.4,
            "pipSnap": false,
            "mix": 82,
            "soundShaper": {
              "enabled": true,
              "preset": "offbeat",
              "stepDiv": "1/2",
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
              "rate": 1,
              "depth": -1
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
            "mix": 86,
            "shift": 1,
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
            "depth": 100,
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
            "preDelay": 10,
            "decay": 1.6,
            "size": 35,
            "diffusion": 25,
            "lowCut": 150,
            "highDamp": 9500,
            "damping": 9500,
            "mix": 20,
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
        "name": "Track 2",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "exo-kepler186f",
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
          "volume": 11,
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
              "rate": 0.4,
              "depth": 1
            },
            "gate": 12,
            "depth": 49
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
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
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
          "volume": 8,
          "pan": 0,
          "tilt": -72,
          "mute": false,
          "solo": false
        },
        "exciterMode": "contour",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -2,
            "snap": 0,
            "depth": 50,
            "glide": 130,
            "glideMode": "step",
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
            "mode": "germanium",
            "driveMin": 39,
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
              "rate": 0.45,
              "depth": 0.65
            },
            "tone": 1150,
            "warmth": 17,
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
            "time": "1/4",
            "feedback": 30,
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
              "ratchet",
              "normal",
              "accent",
              "ratchet",
              "normal",
              "rest",
              "rest"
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
              "contour": "swell",
              "rate": 0.35,
              "depth": 0.65
            },
            "grid": 4,
            "gate": 48,
            "thresh": 3,
            "depth": 2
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "14-jenerous-helping": {
    "id": "14-jenerous-helping",
    "name": "14 Jenerous Helping",
    "globalTransport": {
      "bpm": 145,
      "totalBars": 4,
      "scale": "cMinorPent",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 115.5000114440918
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
        "lowMid": 0,
        "mid": -0.9,
        "air": 0,
        "lowHz": 73.63219235200938,
        "midLowHz": 500,
        "midHighHz": 1488.4297407212423,
        "airHz": 8000,
        "thresh": -20,
        "ratio": 6,
        "attack": 31.478505716323856,
        "release": 693.1001510620117,
        "makeup": 0,
        "scFilter": 60,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1,
        "mono": 115.5000114440918,
        "push": 3.330007553100586,
        "ceil": -0.3,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 2,
        "name": "02 SUB GRAVITY",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "psr-b1913",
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
          "volume": 89,
          "pan": -31,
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
            "cutoff": 220,
            "cutoffHigh": 994,
            "resonance": 4.6,
            "pipSnap": true,
            "mix": 59,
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
            "enabled": true,
            "time": "1/8",
            "feedback": 30,
            "mix": 86,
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
            "shift": 1,
            "grooveLock": false,
            "grooveSlices": 8,
            "grooveSeed": 2,
            "grooveSteps": [
              "accent",
              "normal",
              "accent",
              "normal",
              "normal",
              "rest",
              "ratchet",
              "normal"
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
              "rate": 0.2,
              "depth": 0.33
            },
            "thresh": 0,
            "gate": 10,
            "depth": 24,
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
            "preset": "Custom",
            "preDelay": 19,
            "decay": 0.7962143411069945,
            "size": 78,
            "diffusion": 0,
            "lowCut": 318,
            "highDamp": 6900,
            "damping": 9500,
            "mix": 14,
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
      },
      {
        "id": 3,
        "name": "Track 3",
        "toneIndex": 3,
        "toneName": "Muted Amber",
        "color": "#d6b270",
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
          "pan": 11,
          "tilt": -100,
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
            "shift": 1,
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
              "contour": "wave",
              "rate": 0.35,
              "depth": 0.65
            },
            "grid": 16,
            "gate": 30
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "15-merope-and-sisyphus": {
    "id": "15-merope-and-sisyphus",
    "name": "15 Merope and Sisyphus",
    "globalTransport": {
      "bpm": 70,
      "totalBars": 16,
      "scale": "wholeTone",
      "masterVolume": 80
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 100,
        "monoBass": 144.00009155273438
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
        "low": 1.8,
        "lowMid": 2.5,
        "mid": -2,
        "air": 0.9,
        "lowHz": 73.63219235200938,
        "midLowHz": 680.9350630811986,
        "midHighHz": 914.9710523134812,
        "airHz": 4078.1614832383902,
        "thresh": -38.24999809265137,
        "ratio": 4,
        "attack": 62.94700190544129,
        "release": 693.1001510620117,
        "makeup": 4.949996566772462,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1,
        "mono": 144.00009155273438,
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
          "pan": 0,
          "tilt": 24,
          "mute": false,
          "solo": false
        },
        "exciterMode": "contour",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 100,
            "depth": 40,
            "glide": 60,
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
            "cutoff": 220,
            "cutoffHigh": 5000,
            "resonance": 8.9,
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
            "mode": "data"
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
              "rate": 0.4,
              "depth": 0.57
            },
            "gate": 18,
            "depth": 25,
            "thresh": 35,
            "grid": 12
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/2",
            "steps": 8,
            "cascade": 82,
            "shimmer": 39,
            "timbre": 100,
            "mix": 34
          },
          "reverb": {
            "mode": "room",
            "preset": "Custom",
            "preDelay": 25,
            "decay": 2.4045288692348263,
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
  },
  "16-moondance": {
    "id": "16-moondance",
    "name": "16 Moondance",
    "globalTransport": {
      "bpm": 100,
      "totalBars": 16,
      "scale": "fLydian",
      "masterVolume": 80
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 132,
        "monoBass": 101.9999885559082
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
        "low": 2.4,
        "lowMid": 2.5,
        "mid": -0.9,
        "air": 3.4,
        "lowHz": 128.40352168289022,
        "midLowHz": 345.7525438449985,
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
        "push": 7.02000617980957,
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
        "dataType": "res-galilean",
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
          "volume": 12,
          "pan": 25,
          "tilt": 65,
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
            "enabled": true,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 41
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "17-one-track-cool-clack": {
    "id": "17-one-track-cool-clack",
    "name": "17 One Track Cool Clack",
    "globalTransport": {
      "bpm": 145,
      "totalBars": 8,
      "scale": "wholeTone",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 140,
        "monoBass": 30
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
        "low": 5.4,
        "lowMid": -5.4,
        "mid": 0,
        "air": -0.7,
        "lowHz": 181.76921488769773,
        "midLowHz": 562.453170390141,
        "midHighHz": 1488.4297407212423,
        "airHz": 3000,
        "thresh": -15,
        "ratio": 4,
        "attack": 95.41449237823487,
        "release": 60.90003776550292,
        "makeup": 0,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1.4,
        "mono": 30,
        "push": 4.679997253417969,
        "ceil": -0.3,
        "limiterMode": "clean"
      }
    },
    "tracks": [
      {
        "id": 2,
        "name": "02 SUB GRAVITY",
        "toneIndex": 2,
        "toneName": "Soft Apricot",
        "color": "#d99b77",
        "dataType": "psr-b1913",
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
            "snap": 100,
            "depth": 62,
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
            "enabled": false,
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "18-planetary-slosh": {
    "id": "18-planetary-slosh",
    "name": "18 Planetary Slosh",
    "globalTransport": {
      "bpm": 110,
      "totalBars": 16,
      "scale": "dDorian",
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
        "mid": 2.1,
        "air": -2.2,
        "lowHz": 54.79817248561898,
        "midLowHz": 150,
        "midHighHz": 3310.529479675605,
        "airHz": 10067.392906755711,
        "thresh": -8.250002861022956,
        "ratio": 6,
        "attack": 95.9139752292633,
        "release": 153.54998111724854,
        "makeup": 3.5099945068359375,
        "scFilter": 100,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1.2300003051757813,
        "mono": 0,
        "push": 8.729993820190431,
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
          "volume": 80,
          "pan": 0,
          "tilt": 22,
          "mute": false,
          "solo": false
        },
        "exciterMode": "harmonic",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 100,
            "depth": 82,
            "glide": 170,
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
            "cutoff": 110,
            "cutoffHigh": 3400,
            "resonance": 6.5,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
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
              "contour": "swell",
              "rate": 0.35,
              "depth": 0.98,
              "phraseSync": false
            },
            "mode": "bandpass"
          },
          "overdrive": {
            "enabled": false,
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
            "drive": 71,
            "mix": 21,
            "warmth": 15,
            "tone": 2450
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
            "mix": 54,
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
            "time": "1/2",
            "feedback": 32,
            "mix": 96,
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
              "depth": 1,
              "phraseSync": false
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
              "normal",
              "ratchet",
              "accent",
              "accent",
              "ratchet",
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
            "depth": 17,
            "gate": 71,
            "thresh": 1,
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
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 0,
            "decay": 0.25178508235883346,
            "size": 18,
            "diffusion": 28,
            "lowCut": 90,
            "highDamp": 2800,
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
  }
};
