import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TIMING, buildHowRound, regroupText, nextFlash, afterPromotion, pointsFor, pickLevel, normaliseSave, applyGap, trackOf, putTrack, setRung, afterRound, seededRng as rng } from '../js/engine.js';
import { dotsSvg, maskSvg } from '../js/pictures.js';

const RANGE = { 1: [2, 6], 2: [3, 10], 3: [7, 15] };
const DICE = { 1: 1, 2: 2, 3: 3 };
const SHARE = { 1: 1 / 2, 2: 2 / 3, 3: 2 / 3 };   // of questions shown as dice
const count = (svg, re) => (svg.match(re) || []).length;
const many = (rung) => { const r = rng(rung), out = []; for (let i = 0; i < 2000; i++) out.push(...buildHowRound(Array(10).fill(rung), r)); return out; };

for (const rung of [1, 2, 3]) {
  describe('How many? rung ' + rung, () => {
    const qs = many(rung);
    it('offers four neighbouring counts, low to high, all at least 1', () => {
      for (const q of qs) {
        assert.ok(q.options[0] >= 1);
        assert.deepEqual(q.options, [0, 1, 2, 3].map((i) => q.options[0] + i));
        assert.equal(q.options[q.answerIndex], q.n);
      }
    });
    it('puts the answer in each of the four places equally often', () => {
      for (const slot of [0, 1, 2, 3]) {
        const share = qs.filter((q) => q.answerIndex === slot).length / qs.length;
        assert.ok(Math.abs(share - 0.25) < 0.03, slot + ': ' + share);
      }
    });
    it('never lets the four choices give the answer away', () => {
      const [lo, hi] = RANGE[rung], sets = new Map();
      for (const q of qs) {
        assert.ok(q.options[0] >= lo && q.options[3] <= hi, 'a choice outside the level can be ruled out: ' + q.options);
        const key = q.options.join();
        if (!sets.has(key)) sets.set(key, [0, 0, 0, 0]);
        sets.get(key)[q.answerIndex] += 1;
      }
      for (const [key, places] of sets) {
        const all = places.reduce((a, b) => a + b);
        assert.ok(Math.max(...places) / all < 0.32, key + ': ' + places);
      }
    });
    it('keeps to its counts, and shows them as dice or ten-frames', () => {
      const [lo, hi] = RANGE[rung];
      for (const q of qs) {
        assert.ok(q.n >= lo && q.n <= hi, String(q.n));
        assert.ok(['dice', 'frame'].includes(q.layout), q.layout);
      }
      assert.equal(new Set(qs.map((q) => q.n)).size, hi - lo + 1);
      const share = qs.filter((q) => q.layout === 'dice').length / qs.length;
      assert.ok(Math.abs(share - SHARE[rung]) < 0.03, 'dice share ' + share);
    });
    it('always uses the same number of dice, with real faces adding to the count', () => {
      const faces = new Set();
      for (const q of qs.filter((x) => x.layout === 'dice')) {
        assert.equal(q.dice.length, DICE[rung]);
        assert.equal(q.dice.reduce((a, b) => a + b), q.n);
        for (const d of q.dice) { assert.ok(Number.isInteger(d) && d >= 1 && d <= 6, String(d)); faces.add(d); }
        assert.equal(count(dotsSvg(q), /<rect/g), DICE[rung]);
      }
      assert.ok(faces.size >= 5);
    });
    it('draws a ten-frame the same size whatever the count', () => {
      for (const q of qs.filter((x) => x.layout === 'frame')) assert.equal(count(dotsSvg(q), /<rect/g), rung === 3 ? 20 : 10, 'boxes for ' + q.n);
    });
    it('gives no clue from the question before: its count is as likely as any other choice', () => {
      let offered = 0, repeated = 0;
      for (let i = 1; i < qs.length; i++) {
        if (!(i % 10) || !qs[i].options.includes(qs[i - 1].n)) continue;
        offered += 1;
        if (qs[i].n === qs[i - 1].n) repeated += 1;
      }
      assert.ok(Math.abs(repeated / offered - 0.25) < 0.03, String(repeated / offered));
    });
    it('draws exactly that many dots and writes no number', () => {
      for (const q of qs.slice(0, 500)) {
        const svg = dotsSvg(q);
        assert.equal((svg.match(/<circle/g) || []).length, q.n, JSON.stringify(q));
        assert.ok(!/<text|aria-label|data-|<title/.test(svg));
      }
    });
  });
}

it('lays dice apart, none overlapping', () => {
  for (const q of many(3).filter((x) => x.layout === 'dice').slice(0, 50)) {
    const at = [...dotsSvg(q).matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="100"/g)].map((m) => [Number(m[1]), Number(m[2])]);
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) assert.ok(Math.abs(at[i][0] - at[j][0]) > 100 || Math.abs(at[i][1] - at[j][1]) > 100, JSON.stringify(at));
  }
});

it('jumbles the after-image with dots only, covering the whole space', () => {
  const svg = maskSvg();
  assert.ok(count(svg, /<circle/g) >= 40);
  assert.ok(svg.includes('class="es-mask"') && svg.includes('slice') && !/<text|<rect/.test(svg));
});

it('says how the dots were made up', () => {
  assert.equal(regroupText({ n: 4, layout: 'dice', dice: [4] }), 'There were 4.');
  assert.equal(regroupText({ n: 6, layout: 'dice', dice: [6] }), '6 = 3 + 3');
  assert.equal(regroupText({ n: 3, layout: 'dice', dice: [2, 1] }), '3 = 2 + 1');
  assert.equal(regroupText({ n: 13, layout: 'dice', dice: [5, 2, 6] }), '13 = 5 + 2 + 6');
  assert.equal(regroupText({ n: 7, layout: 'frame' }), '7 = 5 + 2');
  assert.equal(regroupText({ n: 13, layout: 'frame' }), '13 = 10 + 3');
});

describe('flash time', () => {
  it('shortens after three right in a row, lengthens after a wrong, and stays in range', () => {
    assert.equal(nextFlash(1500, true, 2), 1500);
    assert.equal(nextFlash(1500, true, 3), 1275);
    assert.equal(nextFlash(1500, false, 0), 1800);
    assert.equal(nextFlash(TIMING.floor, true, 3), TIMING.floor);
    assert.equal(nextFlash(TIMING.ceiling, false, 0), TIMING.ceiling);
  });
  it('eases half way back to the start when the child moves up', () => {
    assert.equal(afterPromotion(700), 1100);
    assert.equal(afterPromotion(2000), 2000);
  });
});

describe('points', () => {
  it('gives more for a quicker right answer and nothing for a wrong one', () => {
    assert.deepEqual([0, 3000, 3001, 5000, 5001, 60000].map((ms) => pointsFor(true, ms, false)), [3, 3, 2, 2, 1, 1]);
    assert.equal(pointsFor(false, 100, false), 0);
  });
  it('gives one point for a right answer after a second look', () => {
    assert.equal(pointsFor(true, 100, true), 1);
    assert.equal(pointsFor(false, 100, true), 0);
  });
  it('keeps the best points for each level', () => {
    const start = normaliseSave(null, { age: 5 });
    const round = (save, points) => afterRound(save, Array(10).fill({ rung: 1, ok: true, points }), '2026-12-08').save;
    const first = round(trackOf(start, 'how'), 2);
    assert.equal(first.points[1], 20);
    assert.equal(round(first, 1).points[1], 20);
    assert.equal(round(first, 3).points[1], 30);
    assert.deepEqual(afterRound(trackOf(start, 'about'), Array(10).fill({ rung: 1, ok: true }), '2026-12-08').save.points, {});
    assert.deepEqual(normaliseSave({ how: { points: { 1: 31, 2: 12, x: 3 } } }, null).how.points, { 2: 12 });
  });
});

describe('picking a level on the start page', () => {
  const start = { ...normaliseSave({ rung: 1, how: { rung: 1, recent: [true, true], bad: 1 }, flash: 600 }, null) };
  it('moves only that activity, starts its record afresh and dates it', () => {
    const s = pickLevel(start, 'how', 3, '2026-12-08');
    assert.deepEqual([s.how.rung, s.how.recent, s.how.bad, s.rung, s.last], [3, [], 0, 1, '2026-12-08']);
    const about = pickLevel(start, 'about', 2, '2026-12-08');
    assert.deepEqual([about.rung, about.how.rung, about.last], [2, 1, '2026-12-08']);
  });
  it('eases a very short flash when How many? gets harder, and only then', () => {
    assert.equal(pickLevel(start, 'how', 3, '2026-12-08').flash, afterPromotion(600));
    assert.equal(pickLevel(start, 'about', 3, '2026-12-08').flash, 600);
    assert.equal(pickLevel(pickLevel(start, 'how', 3, '2026-12-08'), 'how', 2, '2026-12-08').flash, afterPromotion(600));
  });
  it('changes nothing when the level is already picked', () => {
    assert.equal(pickLevel(start, 'how', 1, '2026-12-08'), start);
  });
});

describe('saved data for two activities', () => {
  it('keeps an existing About how much? save and adds How many?', () => {
    const s = normaliseSave({ v: 1, rung: 2, best: { 2: 9 }, last: '2026-12-07' }, { age: 5 });
    assert.deepEqual([s.rung, s.best[2], s.activity, s.how.rung, s.flash], [2, 9, 'about', 1, 1500]);
  });
  it('survives junk', () => {
    for (const raw of [{ how: 'x', flash: [], activity: 'zz' }, { how: { rung: 99 }, flash: { structured: 5, scatter: 'a' } }, { flash: 'quick' }, { flash: 9e9 }]) {
      const s = normaliseSave(raw, { age: 5 });
      assert.ok(s.how.rung >= 1 && s.how.rung <= 3 && s.activity === 'about');
      assert.ok(s.flash >= TIMING.floor && s.flash <= TIMING.ceiling);
    }
  });
  it('carries over the flash time saved before there was only one', () => {
    assert.equal(normaliseSave({ flash: { structured: 900, scatter: 700 } }, null).flash, 900);
    assert.equal(normaliseSave({ flash: 1100 }, null).flash, 1100);
  });
  it('moves each activity on its own ladder', () => {
    const start = normaliseSave({ rung: 2 }, { age: 5 });
    const up = putTrack(start, 'how', setRung(trackOf(start, 'how'), 1));
    assert.deepEqual([up.rung, up.how.rung], [2, 2]);
    const played = putTrack(up, 'how', afterRound(trackOf(up, 'how'), Array(10).fill({ rung: 2, ok: true }), '2026-12-08').save);
    assert.deepEqual([played.how.best[2], played.best[2], played.last], [10, undefined, '2026-12-08']);
    assert.equal(trackOf(played, 'about').rung, 2);
  });
  it('drops both ladders after a long break', () => {
    const s = normaliseSave({ rung: 3, how: { rung: 3 }, last: '2026-10-01' }, null);
    const d = applyGap(s, '2026-12-07');
    assert.deepEqual([d.rung, d.how.rung], [2, 2]);
  });
});
