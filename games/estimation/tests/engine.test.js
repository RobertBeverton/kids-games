import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROUND_LENGTH, LOG_MAX, WINDOW, defaultsFor, normaliseSave, applyGap, planRound, afterRound, setRung, pushTrial } from '../js/engine.js';

import { seededRng as rng } from '../js/engine.js';
const DAY = '2026-12-07';
const at = (rung) => ({ ...normaliseSave(null, null), rung });
const round = (save, right, n = save.rung === 1 ? 10 : 7) => afterRound(save, [...Array(n)].map((_, i) => ({ rung: save.rung, ok: i < right })).concat([...Array(10 - n)].map(() => ({ rung: 1, ok: false }))), DAY);

describe('start and saved data', () => {
  it('starts by age, never past the rungs that exist', () => {
    assert.equal(defaultsFor({ age: 5 }).rung, 1);
    assert.equal(defaultsFor({ age: 8 }).rung, 3);
    assert.equal(defaultsFor({ age: 11 }).rung, 3);
    assert.equal(defaultsFor(null).rung, 1);
  });
  it('never throws on garbage and returns a usable save', () => {
    for (const raw of [null, undefined, 7, 'x', [], {}, { rung: 'a' }, { rung: 99, recent: 'no', log: {} }, { rung: -3, rounds: [1], best: { zz: 4, 1: 'x' }, last: 5 }]) {
      const s = normaliseSave(raw, { age: 5 });
      assert.ok(s.rung >= 1 && s.rung <= 3 && Array.isArray(s.recent) && Array.isArray(s.log), JSON.stringify(raw));
      assert.ok(s.last === null || typeof s.last === 'string');
      assert.ok(Object.values(s.best).every(Number.isInteger) && !('zz' in s.best));
    }
  });
  it('keeps good data and caps the lists', () => {
    const s = normaliseSave({ rung: 2, recent: Array(50).fill(true), bad: 1, rounds: { 2: 4 }, best: { 2: 9 }, last: DAY, log: Array(500).fill({ ok: true }) }, null);
    assert.deepEqual([s.rung, s.recent.length, s.bad, s.rounds[2], s.best[2], s.last, s.log.length], [2, WINDOW, 1, 4, 9, DAY, LOG_MAX]);
  });
  it('drops one rung after 21 days away, not after 20, and only once', () => {
    const s = { ...at(3), last: '2026-11-16', recent: [true] };
    const dropped = applyGap(s, DAY);
    assert.deepEqual([dropped.rung, dropped.recent.length, dropped.last], [2, 0, DAY]);
    assert.equal(applyGap(dropped, DAY).rung, 2);
    assert.equal(applyGap({ ...at(3), last: '2026-11-17' }, DAY).rung, 3);
    assert.equal(applyGap({ ...at(1), last: '2020-01-01' }, DAY).rung, 1);
  });
});

describe('a round', () => {
  it('mixes 7 from the current rung with 3 from below', () => {
    for (let seed = 0; seed < 500; seed++) {
      const slots = planRound(3, rng(seed));
      assert.equal(slots.length, ROUND_LENGTH);
      assert.deepEqual([1, 2, 3].map((r) => slots.filter((x) => x === r).length), [1, 2, 7]);
      assert.deepEqual([1, 2].map((r) => planRound(2, rng(seed)).filter((x) => x === r).length), [3, 7]);
      assert.ok(planRound(1, rng(seed)).every((x) => x === 1));
    }
  });
});

describe('moving up and down the ladder', () => {
  it('does not promote on one good round', () => { assert.equal(round(at(1), 10).save.rung, 1); });
  it('promotes at 17 of the last 20 over two rounds', () => {
    const r = round(round(at(1), 9).save, 8);
    assert.deepEqual([r.save.rung, r.moved, r.save.recent.length], [2, 1, 0]);
  });
  it('does not promote at 16 of 20', () => { assert.equal(round(round(at(1), 8).save, 8).save.rung, 1); });
  it('needs a full window: three rounds when only 7 questions are current', () => {
    const two = round(round(at(2), 7).save, 7).save;
    assert.equal(two.rung, 2);
    assert.equal(round(two, 7).save.rung, 3);
  });
  it('demotes after two bad rounds in a row, never below 1', () => {
    assert.equal(round(round(at(2), 3).save, 3).save.rung, 1);
    assert.equal(round(round(round(at(2), 3).save, 6).save, 3).save.rung, 2);
    assert.equal(round(round(at(1), 0).save, 0).save.rung, 1);
  });
  it('never passes the top rung', () => {
    let s = at(3);
    for (let i = 0; i < 6; i++) s = round(s, 7).save;
    assert.equal(s.rung, 3);
  });
  it('records the best score, rounds played and the date', () => {
    const s = round(round(at(1), 7).save, 5).save;
    assert.deepEqual([s.best[1], s.rounds[1], s.last], [7, 2, DAY]);
  });
  it('Easier and Harder move one rung, stay in range and clear the window', () => {
    const s = { ...at(2), recent: [true, true], bad: 1 };
    assert.deepEqual([setRung(s, 1).rung, setRung(s, -1).rung, setRung(at(3), 1).rung, setRung(at(1), -1).rung], [3, 1, 3, 1]);
    assert.deepEqual([setRung(s, 1).recent, setRung(s, 1).bad], [[], 0]);
  });
});

describe('trial log', () => {
  it('keeps the newest 200', () => {
    let s = at(1);
    for (let i = 0; i < 250; i++) s = pushTrial(s, { i });
    assert.deepEqual([s.log.length, s.log[0].i, s.log.at(-1).i], [LOG_MAX, 50, 249]);
  });
});

it('an impossible stored date is ignored, not counted as a long break', () => {
  const s = normaliseSave({ rung: 3, last: '2026-13-01' }, null);
  assert.deepEqual([s.last, applyGap(s, DAY).rung], [null, 3]);
});
