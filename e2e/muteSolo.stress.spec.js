// Mute / Solo stress gate: routing reconciliation, phase-locked unmute, solo/mute truth table,
// zero duplicate BufferSources, and a consistent final state after a rapid click burst.
import { test, expect } from '@playwright/test';

const PLAY_SEL = '#playBtn';
const STRIP_SEL = '[data-slot="c1-track-strip"]';
const MUTE_SEL = '[data-slot="c1-mute-btn"]';
const SOLO_SEL = '[data-slot="c1-solo-btn"]';
const MAX_TRACKS = 4;
const LATENCY_BUDGET_MS = 1000;
const AUDIBLE_RMS = 0.001;
const SILENT_RMS = 0.0002;

// Instruments every AudioBufferSource so the spec can count live sources per voice and read the
// (when, offset) each source was started with. Must run before the app bundle loads.
const INSTRUMENT_AUDIO = () => {
  window.__liveSources = new Set();
  window.__srcSeq = 0;
  const proto = (window.BaseAudioContext || window.AudioContext).prototype;
  const origCreate = proto.createBufferSource;
  proto.createBufferSource = function () {
    const src = origCreate.call(this);
    src.__astroId = ++window.__srcSeq;
    window.__liveSources.add(src);
    const origStart = src.start.bind(src);
    src.start = (when, offset) => {
      src.__startWhen = when;
      src.__startOffset = offset || 0;
      return origStart(when, offset);
    };
    const origStop = src.stop.bind(src);
    src.stop = (...args) => {
      window.__liveSources.delete(src);
      return origStop(...args);
    };
    return src;
  };
};

async function snapshot(page) {
  return page.evaluate(() => {
    const s = window.__astroSonicSynth;
    const voices = [...s.trackVoices.entries()].map(([id, v]) => {
      const src = v.sourceNode;
      return {
        id,
        route: v._route ?? null,
        audible: v.audible === true,
        mute: Boolean(v.mixer && v.mixer.mute),
        solo: Boolean(v.mixer && v.mixer.solo),
        volume: v.mixer ? v.mixer.volume : null,
        hasSource: Boolean(src),
        srcId: src ? src.__astroId : null,
        startWhen: src ? src.__startWhen : null,
        startOffset: src ? src.__startOffset : null,
        dur: v.buffer ? v.buffer.duration : null,
        gain: v.gainNode ? v.gainNode.gain.value : null,
        dupes: v.buffer ? [...window.__liveSources].filter((x) => x.buffer === v.buffer).length : 0,
      };
    });
    let rms = 0;
    const a = s.analyser;
    if (a) {
      const buf = new Float32Array(a.fftSize);
      a.getFloatTimeDomainData(buf);
      let acc = 0;
      for (const x of buf) acc += x * x;
      rms = Math.sqrt(acc / buf.length);
    }
    return {
      playing: s.isPlaying,
      ctxState: s.audioCtx ? s.audioCtx.state : 'none',
      ctxTime: s.audioCtx ? s.audioCtx.currentTime : 0,
      masterGain: s.masterGainNode ? s.masterGainNode.gain.value : null,
      masterVolVal: s.masterVolVal ?? null,
      playStartTime: s.playStartTime,
      voices,
      rms,
    };
  });
}

// Truth table: any solo => only solo && !mute audible; otherwise !mute audible.
function expectTruthTable(snap, label) {
  const anySolo = snap.voices.some((v) => v.solo);
  for (const v of snap.voices) {
    const audible = !v.mute && (!anySolo || v.solo);
    expect(v.audible, `${label} | track ${v.id} audible flag`).toBe(audible);
    expect(v.dupes, `${label} | track ${v.id} duplicate BufferSources`).toBe(v.hasSource ? 1 : 0);
    if (audible) {
      expect(v.route, `${label} | track ${v.id} route`).toBe('live');
      expect(v.hasSource, `${label} | track ${v.id} should be sounding`).toBe(true);
      expect(Math.abs(v.gain - v.volume), `${label} | track ${v.id} gainNode`).toBeLessThan(1e-6);
    } else {
      expect(v.route, `${label} | track ${v.id} route`).toBe('bypass');
      expect(v.hasSource, `${label} | track ${v.id} should be stopped`).toBe(false);
      expect(v.gain, `${label} | track ${v.id} gainNode`).toBe(0);
    }
  }
}

// Confirms a source started at the exact transport loop offset (elapsed % loopDuration), not 0.
function expectPhaseLocked(v, snap, label) {
  const dur = v.dur;
  const expected = (((v.startWhen - snap.playStartTime) % dur) + dur) % dur;
  const d = Math.abs(v.startOffset - expected) % dur;
  expect(Math.min(d, dur - d), `${label} | track ${v.id} phase offset`).toBeLessThan(0.002);
}

// Clicks, then waits until the voice's source presence matches expectation. Returns click-to-commit ms.
async function timedCommit(page, click, voiceId, expectSource) {
  const t0 = await page.evaluate(() => performance.now());
  await click();
  await page.waitForFunction(
    ({ id, want }) => {
      const v = window.__astroSonicSynth.trackVoices.get(id);
      return Boolean(v) && Boolean(v.sourceNode) === want;
    },
    { id: voiceId, want: expectSource },
    { polling: 'raf', timeout: 5000 }
  );
  const t1 = await page.evaluate(() => performance.now());
  return Math.round(t1 - t0);
}

test.describe('Mute / Solo stress gate', () => {
  test.setTimeout(240_000);

  test('mute/solo routing, phase-locked unmute, truth table, and burst stability', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });

    await page.addInitScript(INSTRUMENT_AUDIO);

    const latencies = {};
    const mute = (i) => page.locator(MUTE_SEL).nth(i);
    const solo = (i) => page.locator(SOLO_SEL).nth(i);
    let ids = [];

    await test.step('boot, then seed to 3 tracks via + Add Track (01 Celestial Bird boots with 1)', async () => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator(STRIP_SEL).first()).toBeVisible();
      const addBtn = page.getByRole('button', { name: /Add Track/ }).first();
      for (let n = await page.locator(STRIP_SEL).count(); n < 3; n = await page.locator(STRIP_SEL).count()) {
        await expect(addBtn).toBeEnabled();
        await addBtn.click();
        await expect(page.locator(STRIP_SEL)).toHaveCount(n + 1);
      }
      const stripCount = await page.locator(STRIP_SEL).count();
      expect(stripCount).toBeGreaterThanOrEqual(3);
      expect(stripCount).toBeLessThanOrEqual(MAX_TRACKS);
      await page.waitForFunction(
        (want) => {
          const s = window.__astroSonicSynth;
          return Boolean(s) && s.trackVoices.size >= want && [...s.trackVoices.values()].every((v) => v.buffer);
        },
        3,
        { timeout: 90_000, polling: 'raf' }
      );
      ids = await page.evaluate(() => [...window.__astroSonicSynth.trackVoices.keys()]);
      expect(ids.length).toBeGreaterThanOrEqual(3);
      expect(ids.length).toBeLessThanOrEqual(MAX_TRACKS);
    });

    const [id1, id2, id3] = ids;

    await test.step('start playback and confirm every track sounds', async () => {
      await page.locator(PLAY_SEL).click();
      await expect(page.locator(PLAY_SEL)).toContainText('Stop');
      await page.waitForFunction(
        () => {
          const s = window.__astroSonicSynth;
          return s.isPlaying && [...s.trackVoices.values()].every((v) => v.buffer && v.sourceNode);
        },
        null,
        { timeout: 90_000, polling: 'raf' }
      );
      const snap = await snapshot(page);
      expectTruthTable(snap, 'boot');
      await expect
        .poll(async () => (await snapshot(page)).rms, { timeout: 5000, intervals: [50, 100, 200] })
        .toBeGreaterThan(AUDIBLE_RMS);
    });

    await test.step('mute T1, T2, T3 one by one: silenced tracks stop, others continue', async () => {
      const trackIds = [id1, id2, id3];
      for (let k = 0; k < 3; k++) {
        const before = await snapshot(page);
        const keep = before.voices.filter((v) => v.id !== trackIds[k] && v.hasSource).map((v) => [v.id, v.srcId]);
        latencies[`mute T${k + 1}`] = await timedCommit(page, () => mute(k).click(), trackIds[k], false);
        const snap = await snapshot(page);
        expectTruthTable(snap, `mute T${k + 1}`);
        for (const [id, srcId] of keep) {
          const now = snap.voices.find((v) => v.id === id);
          expect(now.srcId, `mute T${k + 1} | track ${id} must continue uninterrupted`).toBe(srcId);
        }
        if (k < 2) {
          await expect
            .poll(async () => (await snapshot(page)).rms, {
              message: `mute T${k + 1} | master must stay non-zero`,
              timeout: 2000,
              intervals: [50, 100, 200],
            })
            .toBeGreaterThan(AUDIBLE_RMS);
        }
      }
      await expect
        .poll(async () => (await snapshot(page)).rms, { timeout: 2000, intervals: [50, 100, 200] })
        .toBeLessThan(SILENT_RMS);
      const silent = await snapshot(page);
      expect(silent.voices.every((v) => !v.hasSource)).toBe(true);
    });

    await test.step('unmute T2 mid-playback: resumes at loop offset, T1/T3 stay stopped', async () => {
      await page.waitForTimeout(400);
      latencies['unmute T2'] = await timedCommit(page, () => mute(1).click(), id2, true);
      await expect
        .poll(async () => (await snapshot(page)).voices.filter((v) => v.hasSource).map((v) => v.id).join(','), {
          timeout: 2000,
          intervals: [50, 100, 200],
        })
        .toBe(String(id2));
      const snap = await snapshot(page);
      expectTruthTable(snap, 'unmute T2');
      expectPhaseLocked(snap.voices.find((v) => v.id === id2), snap, 'unmute T2');
      await expect
        .poll(async () => (await snapshot(page)).rms, { timeout: 2000, intervals: [50, 100, 200] })
        .toBeGreaterThan(AUDIBLE_RMS);
    });

    await test.step('restore T1 and T3: T2 is not restarted, new sources phase-locked', async () => {
      const beforeT2 = (await snapshot(page)).voices.find((v) => v.id === id2).srcId;
      latencies['unmute T1'] = await timedCommit(page, () => mute(0).click(), id1, true);
      latencies['unmute T3'] = await timedCommit(page, () => mute(2).click(), id3, true);
      const snap = await snapshot(page);
      expectTruthTable(snap, 'restore T1+T3');
      expect(snap.voices.find((v) => v.id === id2).srcId, 'T2 must not restart').toBe(beforeT2);
      expectPhaseLocked(snap.voices.find((v) => v.id === id1), snap, 'restore T1');
      expectPhaseLocked(snap.voices.find((v) => v.id === id3), snap, 'restore T3');
      await expect
        .poll(async () => (await snapshot(page)).rms, { timeout: 2000, intervals: [50, 100, 200] })
        .toBeGreaterThan(AUDIBLE_RMS);
    });

    await test.step('solo T1: only T1 sounds, T1 source is not restarted', async () => {
      const keepSrc = (await snapshot(page)).voices.find((v) => v.id === id1).srcId;
      latencies['solo T1'] = await timedCommit(page, () => solo(0).click(), id2, false);
      const snap = await snapshot(page);
      expectTruthTable(snap, 'solo T1');
      expect(snap.voices.find((v) => v.id === id1).srcId, 'soloed T1 must continue uninterrupted').toBe(keepSrc);
      await expect
        .poll(async () => (await snapshot(page)).rms, { timeout: 2000, intervals: [50, 100, 200] })
        .toBeGreaterThan(AUDIBLE_RMS);
    });

    await test.step('solo T1, reselect T2 and T3 in C1: T1 stays live, no audible reset', async () => {
      const before = await snapshot(page);
      const t1Before = before.voices.find((v) => v.id === id1);
      expect(t1Before.route).toBe('live');
      await expect
        .poll(async () => (await snapshot(page)).rms, { timeout: 2000, intervals: [50, 100, 200] })
        .toBeGreaterThan(AUDIBLE_RMS);
      for (const idx of [1, 2]) {
        const strip = page.locator(STRIP_SEL).nth(idx);
        const targetId = Number(await strip.getAttribute('data-track-id'));
        await strip.click({ position: { x: 4, y: 4 } });
        await page.waitForFunction(
          (id) => window.__astroSonicSynth && window.__astroSonicSynth.selectedTrackId === id,
          targetId,
          { polling: 'raf', timeout: 2000 }
        );
      }
      const snap = await snapshot(page);
      expectTruthTable(snap, 'reselect T2/T3 while T1 soloed');
      const t1 = snap.voices.find((v) => v.id === id1);
      expect(t1.route, 'soloed T1 must stay on live channel strip after reselection').toBe('live');
      expect(t1.srcId, 'soloed T1 source must not restart on reselection').toBe(t1Before.srcId);
      expect(Math.abs(t1.gain - t1Before.gain), 'soloed T1 gain must be unchanged').toBeLessThan(1e-6);
      expect(t1.gain, 'soloed T1 gain must equal its mixer volume').toBeCloseTo(t1.volume, 6);
      await expect
        .poll(async () => (await snapshot(page)).rms, {
          message: 'no audible reset on reselection',
          timeout: 2000,
          intervals: [50, 100, 200],
        })
        .toBeGreaterThan(AUDIBLE_RMS);
    });

    await test.step('switch Solo T1 to T2: only T2 sounds', async () => {
      const t0 = await page.evaluate(() => performance.now());
      await solo(0).click();
      await solo(1).click();
      await page.waitForFunction(
        ({ id }) => Boolean(window.__astroSonicSynth.trackVoices.get(id)?.sourceNode),
        { id: id2 },
        { polling: 'raf', timeout: 5000 }
      );
      latencies['solo switch T1->T2'] = Math.round((await page.evaluate(() => performance.now())) - t0);
      await expect
        .poll(async () => (await snapshot(page)).voices.filter((v) => v.hasSource).map((v) => v.id).join(','), {
          timeout: 2000,
          intervals: [50, 100, 200],
        })
        .toBe(String(id2));
      const snap = await snapshot(page);
      expectTruthTable(snap, 'solo T2');
      expect(snap.rms).toBeGreaterThan(AUDIBLE_RMS);
    });

    await test.step('disable Solo: all unmuted tracks audible, T2 not restarted, phase-locked', async () => {
      const beforeT2 = (await snapshot(page)).voices.find((v) => v.id === id2).srcId;
      latencies['solo off'] = await timedCommit(page, () => solo(1).click(), id1, true);
      await page.waitForFunction(
        (trackIds) => trackIds.every((id) => Boolean(window.__astroSonicSynth.trackVoices.get(id)?.sourceNode)),
        [id1, id2, id3],
        { polling: 'raf', timeout: 5000 }
      );
      const snap = await snapshot(page);
      expectTruthTable(snap, 'solo off');
      expect(snap.voices.find((v) => v.id === id2).srcId, 'T2 must not restart on solo off').toBe(beforeT2);
      expectPhaseLocked(snap.voices.find((v) => v.id === id1), snap, 'solo off T1');
      expectPhaseLocked(snap.voices.find((v) => v.id === id3), snap, 'solo off T3');
      expect(snap.rms).toBeGreaterThan(AUDIBLE_RMS);
    });

    await test.step('rapid mute/solo burst: consistent final state', async () => {
      await page.evaluate(async () => {
        const mutes = document.querySelectorAll('[data-slot="c1-mute-btn"]');
        const solos = document.querySelectorAll('[data-slot="c1-solo-btn"]');
        for (let i = 0; i < 60; i++) {
          if (i % 2 === 0) mutes[i % mutes.length].click();
          else solos[(i * 7) % solos.length].click();
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
      });
      const snap = await snapshot(page);
      expectTruthTable(snap, 'burst');
      if (snap.voices.some((v) => v.audible)) {
        expect(snap.rms).toBeGreaterThan(AUDIBLE_RMS);
      } else {
        await expect.poll(async () => (await snapshot(page)).rms, { timeout: 2000 }).toBeLessThan(SILENT_RMS);
      }
    });

    await test.step('zero console / page errors', async () => {
      expect(errors, errors.join('\n')).toEqual([]);
    });

    console.log('[muteSolo.stress] click-to-commit latency (ms):', JSON.stringify(latencies, null, 2));
    for (const [label, ms] of Object.entries(latencies)) {
      expect(ms, `${label} latency`).toBeLessThan(LATENCY_BUDGET_MS);
    }
  });
});
