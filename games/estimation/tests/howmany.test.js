import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TIMING, buildHowMany, buildHowRound, regroupText, nextFlash, afterPromotion, familyOf, normaliseSave, applyGap, trackOf, putTrack, setRung, afterRound, seededRng as rng } from '../js/engine.js';
import { dotsSvg } from '../js/pictures.js';

const RANGE = { 1: [2, 6], 2: [2, 10], 3: [5, 15] };
const LAYOUTS = { 1: ['dice', 'frame'], 2: ['bar', 'dice', 'frame'], 3: ['bar', 'frame', 'groups'] };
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
    it('keeps to its counts and layouts, and uses all of them', () => {
      const [lo, hi] = RANGE[rung];
      for (const q of qs) {
        assert.ok(q.n >= lo && q.n <= hi, String(q.n));
        assert.ok(LAYOUTS[rung].includes(q.layout), q.layout);
        if (q.layout === 'dice') assert.ok(q.n <= 6);
      }
      assert.equal(new Set(qs.map((q) => q.n)).size, hi - lo + 1);
      assert.deepEqual([...new Set(qs.map((q) => q.layout))].sort(), LAYOUTS[rung]);
    });
    it('never shows the same count twice in a row', () => {
      for (let i = 1; i < qs.length; i++) if (i % 10) assert.notEqual(qs[i].n, qs[i - 1].n);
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

it('splits scattered dots into groups of 2 to 5 in different places', () => {
  for (const q of many(3).filter((x) => x.layout === 'groups')) {
    assert.ok(q.groups.length >= 2 && q.groups.length <= 4);
    assert.ok(q.groups.every((g) => g.size >= 2 && g.size <= 5));
    assert.equal(q.groups.reduce((a, g) => a + g.size, 0), q.n);
    assert.equal(new Set(q.groups.map((g) => g.spot)).size, q.groups.length);
  }
});

it('lists scattered groups in reading order: top left, top right, bottom left, bottom right', () => {
  for (const q of many(3).filter((x) => x.layout === 'groups')) {
    const spots = q.groups.map((g) => g.spot);
    assert.deepEqual(spots, [...spots].sort());
  }
});

it('does not let two small groups in opposite corners read as one row', () => {
  for (const [a, b] of [[0, 3], [1, 2]]) {
    for (const [first, second] of [[3, 2], [2, 2], [2, 3], [3, 3]]) {
      const svg = dotsSvg({ n: first + second, layout: 'groups', groups: [{ size: first, spot: a, dx: 0, dy: 0 }, { size: second, spot: b, dx: 0, dy: 0 }] });
      const dots = [...svg.matchAll(/cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
      const inLine = dots.filter(([x, y]) => Math.abs(a === 0 ? x - y : x + y - 100) < 1).length;
      assert.ok(inLine <= 2, `${first}+${second} in ${a} and ${b}: ${inLine} dots in one line`);
    }
  }
});

it('says how the dots were made up', () => {
  assert.equal(regroupText({ n: 4, layout: 'dice' }), 'There were 4.');
  assert.equal(regroupText({ n: 7, layout: 'frame' }), '7 = 5 + 2');
  assert.equal(regroupText({ n: 10, layout: 'bar' }), '10 = 5 + 5');
  assert.equal(regroupText({ n: 13, layout: 'frame' }), '13 = 10 + 3');
  assert.equal(regroupText({ n: 12, layout: 'groups', groups: [{ size: 4 }, { size: 3 }, { size: 5 }] }), '12 = 4 + 3 + 5');
});

describe('flash time', () => {
  const t = TIMING.structured;
  it('shortens after three right in a row, lengthens after a wrong, and stays in range', () => {
    assert.equal(nextFlash(1500, 'structured', true, 2), 1500);
    assert.equal(nextFlash(1500, 'structured', true, 3), 1275);
    assert.equal(nextFlash(1500, 'structured', false, 0), 1800);
    assert.equal(nextFlash(t.floor, 'structured', true, 3), t.floor);
    assert.equal(nextFlash(t.ceiling, 'structured', false, 0), t.ceiling);
  });
  it('eases half way back to the start when the child moves up', () => {
    assert.equal(afterPromotion(700, 'structured'), 1100);
    assert.equal(afterPromotion(2000, 'structured'), 2000);
  });
  it('times scattered dots separately', () => {
    assert.equal(familyOf({ layout: 'groups' }), 'scatter');
    assert.equal(familyOf({ layout: 'bar' }), 'structured');
  });
});

describe('saved data for two activities', () => {
  it('keeps an existing About how much? save and adds How many?', () => {
    const s = normaliseSave({ v: 1, rung: 2, best: { 2: 9 }, last: '2026-12-07' }, { age: 5 });
    assert.deepEqual([s.rung, s.best[2], s.activity, s.how.rung, s.flash], [2, 9, 'about', 1, { structured: 1500, scatter: 1000 }]);
  });
  it('survives junk', () => {
    for (const raw of [{ how: 'x', flash: [], activity: 'zz' }, { how: { rung: 99 }, flash: { structured: 5, scatter: 'a' } }]) {
      const s = normaliseSave(raw, { age: 5 });
      assert.ok(s.how.rung >= 1 && s.how.rung <= 3 && s.activity === 'about');
      assert.ok(s.flash.structured >= TIMING.structured.floor && s.flash.scatter >= TIMING.scatter.floor);
    }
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
