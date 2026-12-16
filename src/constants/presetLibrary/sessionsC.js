// Factory C0 presets 19-26: converted from "12-7 preset candidates" .astrosonic sessions (embeddedAssets stripped).
// Track registry fields (datapoints / provenance / archetype) are regenerated on hydration.
export const SESSION_PRESETS_C = {
  "19-proton-drain": {
    "id": "19-proton-drain",
    "name": "19 Proton Drain",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 0.5,
      "scale": "cMinorPent",
      "masterVolume": 85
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
        "push": 3.8699958801269534,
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
        "dataType": "sol-halloween03",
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
            "cutoff": 65,
            "cutoffHigh": 514,
            "resonance": 8.4,
            "pipSnap": true,
            "mix": 49,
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
              "rate": 0.39,
              "depth": 1,
              "phraseSync": false
            },
            "mode": "highpass"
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
            "panLeft": -68,
            "panRight": 100,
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
            "mode": "widen",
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
              "rate": 0.4,
              "depth": 0.89,
              "phraseSync": false
            },
            "thresh": 0,
            "grid": 8,
            "gate": 49
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 14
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
    ],
    "selectedTrackId": 1,
    "visualizerSource": "track"
  },
  "20-radio-ready": {
    "id": "20-radio-ready",
    "name": "20 Radio Ready",
    "globalTransport": {
      "bpm": 82,
      "totalBars": 0.5,
      "scale": "dDorian",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 200,
        "monoBass": 111.00013732910156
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
        "thresh": -20,
        "ratio": 2,
        "attack": 10,
        "release": 150,
        "makeup": 0,
        "scFilter": 20,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 2,
        "mono": 111.00013732910156,
        "push": 0,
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
        "dataType": "cosmo-m87-jet",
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
          "tilt": -46,
          "mute": false,
          "solo": false
        },
        "exciterMode": "chime",
        "mappingModules": {
          "pitch": {
            "enabled": true,
            "register": -1,
            "snap": 100,
            "depth": 20,
            "glide": 45,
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
            "feedback": 46,
            "mix": 43,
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
              "rate": 0.4,
              "depth": 1
            }
          },
          "density": {
            "enabled": true,
            "rate": 2,
            "mix": 41,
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
            "gate": 20
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "up",
            "division": "1/8",
            "steps": 4,
            "cascade": 81,
            "shimmer": 0,
            "timbre": 100,
            "mix": 29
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
    ],
    "selectedTrackId": 1,
    "visualizerSource": "track"
  },
  "21-rev-it-up": {
    "id": "21-rev-it-up",
    "name": "21 Rev it UP",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 8,
      "scale": "cMinorPent",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 155,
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
        "low": 3.8,
        "lowMid": 2.7,
        "mid": -0.9,
        "air": -1.9,
        "lowHz": 62.97144568461877,
        "midLowHz": 796.2139188471764,
        "midHighHz": 1488.4297407212423,
        "airHz": 3368.5662260233325,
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
        "push": 5.130000686645508,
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
        "dataType": "psr-crab",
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
            "enabled": true,
            "direction": "up",
            "division": "1/16",
            "steps": 4,
            "cascade": 35,
            "shimmer": 0,
            "timbre": 0,
            "mix": 34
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
    ],
    "selectedTrackId": 1,
    "visualizerSource": "track"
  },
  "22-sirius-conversation": {
    "id": "22-sirius-conversation",
    "name": "22 Sirius Conversation",
    "globalTransport": {
      "bpm": 69,
      "totalBars": 1,
      "scale": "eMinor",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 151,
        "monoBass": 0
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
            "mix": 61,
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
            "cutoffHigh": 1760,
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
              "depth": 0.65,
              "phraseSync": false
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
            "shimmer": 54,
            "timbre": 56,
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
    ],
    "selectedTrackId": 3,
    "visualizerSource": "track"
  },
  "23-space-porch-banjo": {
    "id": "23-space-porch-banjo",
    "name": "23 Space Porch Banjo",
    "globalTransport": {
      "bpm": 118,
      "totalBars": 2,
      "scale": "fLydian",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 157,
        "monoBass": 0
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
        "low": -3.2,
        "lowMid": 0,
        "mid": 2.8,
        "air": 0,
        "lowHz": 155.45198203139046,
        "midLowHz": 500,
        "midHighHz": 1107.7115465317522,
        "airHz": 8000,
        "thresh": -12.749996185302734,
        "ratio": 4,
        "attack": 82.92697332382203,
        "release": 95.55007553100585,
        "makeup": 0,
        "scFilter": 60,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1.5700008392333984,
        "mono": 0,
        "push": 1.530010986328125,
        "ceil": -2.453500900268555,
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
              "rate": 1,
              "depth": 0.25,
              "phraseSync": false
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
    ],
    "selectedTrackId": 3,
    "visualizerSource": "track"
  },
  "24-space-rocks": {
    "id": "24-space-rocks",
    "name": "24 Space Rocks",
    "globalTransport": {
      "bpm": 145,
      "totalBars": 8,
      "scale": "cosmicPhrygian",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 117,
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "25-stygian-phrygian": {
    "id": "25-stygian-phrygian",
    "name": "25 Stygian Phrygian",
    "globalTransport": {
      "bpm": 90,
      "totalBars": 0.5,
      "scale": "cosmicPhrygian",
      "masterVolume": 85
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 129,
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
        "low": 0.1,
        "lowMid": 1.8,
        "mid": -0.9,
        "air": 0,
        "lowHz": 76.23630534019424,
        "midLowHz": 456.58386668466704,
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
        "width": 1.2900001525878906,
        "mono": 0,
        "push": 8.010008239746094,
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
            "mix": 45,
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
          "volume": 26,
          "pan": 0,
          "tilt": -87,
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
            "grooveSlices": 2,
            "grooveSeed": 0,
            "grooveSteps": [
              "accent",
              "rest",
              "rest",
              "accent",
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
          "volume": 29,
          "pan": 50,
          "tilt": -100,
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
    ],
    "selectedTrackId": 2,
    "visualizerSource": "track"
  },
  "26-we-can-dance": {
    "id": "26-we-can-dance",
    "name": "26 We Can Dance",
    "globalTransport": {
      "bpm": 110,
      "totalBars": 2,
      "scale": "dDorian",
      "masterVolume": 80
    },
    "masterBus": {
      "spatial": {
        "stereoWidth": 123,
        "monoBass": 151.5000343322754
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
        "thresh": -8.250002861022956,
        "ratio": 6,
        "attack": 95.9139752292633,
        "release": 153.54998111724854,
        "makeup": 3.5099945068359375,
        "scFilter": 100,
        "spatialEnabled": true,
        "limiterEnabled": true,
        "width": 1.2300003051757813,
        "mono": 151.5000343322754,
        "push": 6.749996566772463,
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
        "dataType": "cosmo-m87-jet",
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
            "cutoffHigh": 1760,
            "resonance": 3.1,
            "pipSnap": false,
            "mix": 100,
            "soundShaper": {
              "enabled": false,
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
              "rate": 0.35,
              "depth": 0.98
            },
            "mode": "bandpass"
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
            "drive": 71,
            "mix": 31,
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
            "panLeft": -83,
            "panRight": 82,
            "mix": 100,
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
              "contour": "pluck",
              "rate": 0.35,
              "depth": 1,
              "phraseSync": false
            },
            "spread": 50,
            "mode": "data"
          },
          "delay": {
            "enabled": true,
            "time": "1/2",
            "feedback": 30,
            "mix": 94,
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
              "contour": "wave",
              "rate": 0.74,
              "depth": 0.1,
              "phraseSync": false
            },
            "depth": 18,
            "gate": 71,
            "thresh": 0,
            "grid": 16
          },
          "arpeggiator": {
            "enabled": true,
            "direction": "alt",
            "division": "1/8",
            "steps": 4,
            "cascade": 79,
            "shimmer": 86,
            "timbre": 0,
            "mix": 9
          },
          "reverb": {
            "mode": "conv",
            "preset": "Custom",
            "preDelay": 18,
            "decay": 0.39905246299377595,
            "size": 30,
            "diffusion": 62,
            "lowCut": 90,
            "highDamp": 2800,
            "damping": 2800,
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
