import React, { useState } from 'react';

const CSS = `
.tdt-btn{font-family:ui-monospace,monospace;font-weight:700;letter-spacing:.08em;color:#c5d0e6;cursor:pointer;position:relative;
  display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;border:1px solid #2c3a57;
  background:linear-gradient(180deg,#2a3448 0%,#1a2233 45%,#232d42 100%),repeating-linear-gradient(90deg,rgba(255,255,255,.04) 0 1px,transparent 1px 3px);
  box-shadow:0 2px 3px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.18);transition:box-shadow .12s,color .12s,border-color .12s,transform .06s;}
.tdt-sm{height:24px;padding:0 12px;font-size:10px}
.tdt-lg{height:36px;padding:0 20px;font-size:12px}
.tdt-btn:hover{color:#00e5ff;box-shadow:0 2px 3px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.18),0 0 10px rgba(0,229,255,.45)}
.tdt-btn:active{transform:translateY(1px);box-shadow:inset 0 2px 4px rgba(0,0,0,.8)}
.tdt-btn.on{color:#00e5ff;border-color:#00e5ff;background:linear-gradient(180deg,#0b1f2b,#0f2c3a);
  box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 0 12px rgba(0,229,255,.55);text-shadow:0 0 6px #00e5ff}
.tdt-pill{border-radius:9999px;box-shadow:0 2px 3px rgba(0,0,0,.7),inset 0 1px 1px rgba(255,255,255,.25),inset 0 -2px 2px rgba(0,0,0,.6)}
.tdt-pill.on{box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 0 12px rgba(0,229,255,.55),0 0 0 1px rgba(0,229,255,.4)}
.tdt-rect{border-radius:2px;border-top:1px solid #6f82a6}
.tdt-rect.on{border-top-color:#00e5ff}
.tdt-pip{position:absolute;top:3px;left:3px;width:3px;height:3px;background:#00e5ff;box-shadow:0 0 5px #00e5ff,0 0 2px #fff}
.tdt-del{color:#ff8a8a;border-color:#ff4d4d;background:linear-gradient(180deg,#1f2430,#141821)}
.tdt-del:hover{color:#ff4d4d;box-shadow:0 2px 3px rgba(0,0,0,.7),0 0 12px rgba(255,77,77,.55)}
.tdt-del.on{color:#ff4d4d;border-color:#ff4d4d;background:linear-gradient(180deg,#2a1216,#3a181d);
  box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 0 12px rgba(255,77,77,.6);text-shadow:0 0 6px #ff4d4d}
.tdt-dual{display:inline-flex;align-items:stretch;border-radius:9999px;overflow:hidden;border:1px solid #2c3a57;height:36px;
  box-shadow:0 2px 3px rgba(0,0,0,.7),inset 0 1px 1px rgba(255,255,255,.2)}
.tdt-dual button{font-family:ui-monospace,monospace;font-weight:700;font-size:12px;letter-spacing:.08em;color:#8fa0c0;cursor:pointer;border:none;padding:0 18px;white-space:nowrap;
  background:linear-gradient(180deg,#2a3448,#1a2233);transition:all .12s}
.tdt-dual button:hover{color:#00e5ff}
.tdt-dual button:active{transform:translateY(1px)}
.tdt-dual button.on{color:#00e5ff;background:linear-gradient(180deg,#0b1f2b,#0f2c3a);box-shadow:inset 0 0 0 1px #00e5ff,0 0 10px rgba(0,229,255,.5);text-shadow:0 0 6px #00e5ff}
.tdt-dual .sep{display:flex;align-items:center;color:#5a6e8c;background:#141b29;padding:0 4px;font-size:12px;font-family:ui-monospace,monospace}
.tdt-chk{display:inline-flex;align-items:center;gap:10px;background:none;border:none;padding:4px 0;cursor:pointer;
  font-family:ui-monospace,monospace;font-size:11px;letter-spacing:.08em;color:#9fb0cf;white-space:nowrap}
.tdt-chk:hover{color:#00e5ff}
.tdt-led{width:16px;height:16px;background:#070a10;border:1px solid #1a2233;box-shadow:inset 0 2px 4px rgba(0,0,0,.95);display:inline-flex;align-items:center;justify-content:center;flex:none}
.tdt-led i{width:5px;height:5px;background:#1c2638}
.tdt-led.on i{width:8px;height:8px;background:#00e5ff;box-shadow:0 0 4px #00e5ff,0 0 1px #fff}
.tdt-led.cp{width:12px;height:12px}
.tdt-led.cp i{width:4px;height:4px}
.tdt-led.cp.on i{width:6px;height:6px}
.tdt-rock{display:inline-flex;flex-direction:column;width:64px;border:1px solid #1a2233;border-radius:3px;background:#070a10;padding:3px;gap:2px;box-shadow:inset 0 2px 4px rgba(0,0,0,.9),0 1px 0 rgba(255,255,255,.06)}
.tdt-rock button{font-family:ui-monospace,monospace;font-weight:700;font-size:10px;letter-spacing:.1em;height:26px;cursor:pointer;color:#6b7d9e;border:1px solid #2c3a57;border-radius:2px;
  background:linear-gradient(180deg,#2e394f,#1a2233);box-shadow:0 2px 2px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.2);transition:all .1s}
.tdt-rock button.on{color:#00e5ff;border-color:#00e5ff;background:linear-gradient(180deg,#0b1f2b,#0f2c3a);transform:translateY(1px);
  box-shadow:inset 0 2px 3px rgba(0,0,0,.7),0 0 10px rgba(0,229,255,.6);text-shadow:0 0 6px #00e5ff}
.tdt-rock button:hover:not(.on){color:#c5d0e6}
.tdt-lever{position:relative;width:56px;height:84px;background:none;border:none;cursor:pointer;padding:0}
.tdt-lever .collar{position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;
  background:radial-gradient(circle at 35% 30%,#4a5873,#1a2233 70%);border:1px solid #2c3a57;box-shadow:0 2px 4px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.25),inset 0 0 0 4px #10161f}
.tdt-lever .bat{position:absolute;left:50%;top:50%;width:10px;height:34px;margin-left:-5px;border-radius:5px;transform-origin:50% 0;
  background:linear-gradient(90deg,#5b6a88,#c5d0e6 40%,#7d8cab 60%,#3a4660);box-shadow:0 2px 4px rgba(0,0,0,.7);transition:transform .18s cubic-bezier(.4,1.6,.5,1)}
.tdt-lever .bat::after{content:'';position:absolute;bottom:-3px;left:-2px;width:14px;height:10px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#e3ebfa,#6b7a98)}
.tdt-lever.up .bat{transform:rotate(180deg)}
.tdt-lever.up .bat::after{box-shadow:0 0 8px #00e5ff}
.tdt-lever:hover .collar{border-color:#00e5ff}
.tdt-sil{font-family:ui-monospace,monospace;font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:#627796;cursor:default;user-select:none;background:none;border:none}
.tdt-read{font-family:ui-monospace,monospace;font-size:12px;color:#00e5ff;cursor:default;user-select:none;background:none;border:none}
.tdt-badge{display:inline-block;font-family:ui-monospace,monospace;font-size:10px;letter-spacing:.12em;color:#3d4e6b;background:#070a12;
  padding:6px 12px;border-radius:1px;border-left:2px solid #1a2233;border-right:2px solid #1a2233;box-shadow:inset 0 2px 5px rgba(0,0,0,.95),inset 0 -1px 0 rgba(255,255,255,.04);cursor:default;user-select:none}
.tdt-row{display:flex;flex-wrap:wrap;gap:16px;align-items:center}
`;

function Btn({ id, shape, size, label, variant, pip, state, toggle }) {
  const on = !!state[id];
  const cls = ['tdt-btn', `tdt-${size}`, `tdt-${shape}`, variant === 'del' ? 'tdt-del' : '', on ? 'on' : ''].join(' ');
  return (
    <button type="button" className={cls} aria-pressed={on} data-slot={`btn-${id}`} onClick={() => toggle(id)}>
      {pip && <span className="tdt-pip" data-slot={`pip-${id}`} />}
      {label}
    </button>
  );
}

function Check({ id, compact, label, state, toggle }) {
  const on = !!state[id];
  return (
    <button type="button" role="checkbox" aria-checked={on} className="tdt-chk" data-slot={`chk-${id}`} onClick={() => toggle(id)}>
      <span className={`tdt-led${compact ? ' cp' : ''}${on ? ' on' : ''}`}><i /></span>
      <span>{label}</span>
    </button>
  );
}

function Group({ label, children }) {
  return (
    <div className="flex flex-col gap-2" style={{ minWidth: 0 }}>
      <span className="tdt-sil">{label}</span>
      <div className="tdt-row">{children}</div>
    </div>
  );
}

function Bay({ title, slot, children }) {
  return (
    <div data-slot={slot} className="rounded border" style={{ borderColor: '#161e2e', background: '#0b0f17', padding: 20, width: '100%', boxSizing: 'border-box' }}>
      <div className="font-mono text-xs mb-4" style={{ color: '#5a6e8c' }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>{children}</div>
    </div>
  );
}

export function TactileDraftShowcase() {
  const [btn, setBtn] = useState({ 'rect-lg-active': true, 'pill-lg-play': true, 'pill-sm-gate': true, 'rect-sm-sync': true });
  const [chk, setChk] = useState({ std: true, cmp: false });
  const [ab, setAb] = useState('prep');
  const [rock, setRock] = useState('play');
  const [lever, setLever] = useState('up');
  const toggleBtn = (id) => setBtn((s) => ({ ...s, [id]: !s[id] }));
  const toggleChk = (id) => setChk((s) => ({ ...s, [id]: !s[id] }));
  const p = { state: btn, toggle: toggleBtn };

  return (
    <div data-slot="tactile-draft-catalog" style={{ background: '#06080d', display: 'flex', flexDirection: 'column', gap: 24, padding: 8 }}>
      <style>{CSS}</style>

      <Bay title="L2-BTN // INDUSTRIAL PUSH BUTTONS" slot="draft-btn-matrix">
        <Group label="Row A // Industrial Rect // L2-BTN-REC">
          <Btn id="rect-lg-rest" shape="rect" size="lg" label="[ REPLACE CSV ]" {...p} />
          <Btn id="rect-lg-active" shape="rect" size="lg" label="[ COMMIT ASSET ]" {...p} />
          <Btn id="rect-lg-pip" shape="rect" size="lg" pip label="[ SCAN DATA ]" {...p} />
          <Btn id="rect-lg-del" shape="rect" size="lg" variant="del" label="[ ✕ DELETE ASSET ]" {...p} />
          <Btn id="rect-sm-rest" shape="rect" size="sm" label="[ RENAME ]" {...p} />
          <Btn id="rect-sm-sync" shape="rect" size="sm" label="[ SYNC ]" {...p} />
          <Btn id="rect-sm-del" shape="rect" size="sm" variant="del" label="[ ✕ ]" {...p} />
        </Group>
        <Group label="Row B // Pill Capsule // L2-BTN-PIL">
          <Btn id="pill-lg-play" shape="pill" size="lg" label="( ▶ AUDITION )" {...p} />
          <Btn id="pill-lg-pause" shape="pill" size="lg" label="( ◼ PAUSE )" {...p} />
          <Btn id="pill-sm-filter" shape="pill" size="sm" label="( FILTER )" {...p} />
          <Btn id="pill-sm-gate" shape="pill" size="sm" label="( GATE ON )" {...p} />
          <div className="tdt-dual" role="group" data-slot="btn-pill-dual">
            <button type="button" className={ab === 'prep' ? 'on' : ''} aria-pressed={ab === 'prep'} onClick={() => setAb('prep')}>( PREPARED</button>
            <span className="sep">│</span>
            <button type="button" className={ab === 'raw' ? 'on' : ''} aria-pressed={ab === 'raw'} onClick={() => setAb('raw')}>RAW )</button>
          </div>
        </Group>
      </Bay>

      <Bay title="L2-SW & L2-CHK // HARDWARE SWITCHES & INDICATORS" slot="draft-chk-matrix">
        <div className="tdt-row" style={{ alignItems: 'flex-start', gap: 40 }}>
          <Group label="A // Milled LED Checkbox // L2-CHK-LED">
            <div className="flex flex-col gap-3">
              <Check id="std" label="Silence Below Floor" state={chk} toggle={toggleChk} />
              <Check id="cmp" compact label="Auto-Clamp Spikes" state={chk} toggle={toggleChk} />
            </div>
          </Group>
          <Group label="B // Rocker // L2-SW-02">
            <div className="tdt-rock" data-slot="sw-rocker" role="group">
              <button type="button" className={rock === 'play' ? 'on' : ''} aria-pressed={rock === 'play'} onClick={() => setRock('play')}>PLAY</button>
              <button type="button" className={rock === 'stop' ? 'on' : ''} aria-pressed={rock === 'stop'} onClick={() => setRock('stop')}>STOP</button>
            </div>
          </Group>
          <Group label="C // Lever Bat // L2-SW-01">
            <button type="button" role="switch" aria-checked={lever === 'up'} data-slot="sw-lever"
              className={`tdt-lever ${lever}`} onClick={() => setLever((v) => (v === 'up' ? 'down' : 'up'))}>
              <span className="collar" /><span className="bat" />
            </button>
            <span className="tdt-read">{lever.toUpperCase()}</span>
          </Group>
        </div>
      </Bay>

      <Bay title="L2-LBL // SURFACE MARKINGS & IDENTIFIERS (NON-CLICKABLE)" slot="draft-lbl-matrix">
        <div className="tdt-row" style={{ gap: 24 }}>
          <span className="tdt-sil" data-slot="lbl-silkscreen">PITCH SENSITIVITY // GAMUT CONTROL</span>
          <span className="tdt-read" data-slot="lbl-readout">240 SAMPLES // 0 NULLS // 140–960 HZ</span>
          <span className="tdt-badge" data-slot="lbl-badge-vlt">// L4-VLT //</span>
          <span className="tdt-badge" data-slot="lbl-badge-rom">[ FACTORY ROM ]</span>
        </div>
      </Bay>
    </div>
  );
}

export default TactileDraftShowcase;