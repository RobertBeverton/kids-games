import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, poolFor, buildAbout, buildRound, planRound, revealText } from '../js/engine.js';
import { seededRng as rng } from '../js/engine.js';

const nearest = (x, step) => Math.round(x / step) * step;
const many = (rung, n = 20000) => { const r = rng(rung), out = []; while (out.length < n) { const used = new Set(); for (let i = 0; i < 10; i++) out.push(buildAbout(rung, r, used)); } return out; };

describe('pools', () => {
  it('are big enough', () => {
    assert.equal(poolFor(1).length, 30);           // personas and ponytail, 2026-12-07: 3-39 is enough for the first rung
    assert.ok(poolFor(2).length >= 60);
    assert.ok(poolFor(3).filter((q) => q.exact % 5 !== 0).length >= 150);
  });
});

for (const rung of [1, 2, 3]) {
  describe('rung ' + rung, () => {
    const step = STEPS[rung], qs = many(rung);
    it('offers three neighbouring benchmarks, low to high, with the nearest one marked right', () => {
      for (const q of qs) {
        assert.ok(q.options[0] >= 0 && q.options[0] % step === 0);
        assert.deepEqual(q.options, [q.options[0], q.options[0] + step, q.options[0] + 2 * step]);
        assert.equal(q.options[q.answerIndex], nearest(q.exact, step), JSON.stringify(q));
      }
    });
    it('puts the answer low, middle and high equally often', () => {
      for (const slot of [0, 1, 2]) {
        const share = qs.filter((q) => q.answerIndex === slot).length / qs.length;
        assert.ok(Math.abs(share - 1 / 3) < 0.03, slot + ': ' + share);
      }
    });
    it('never repeats a question in a round', () => {
      for (let i = 0; i < qs.length; i += 10) assert.equal(new Set(qs.slice(i, i + 10).map((q) => q.text)).size, 10);
    });
    it('keeps to the rung rules', () => {
      for (const q of qs) {
        if (rung === 1) assert.ok(q.a >= 3 && q.a <= 39 && q.a % 5 !== 0);
        if (rung === 2) assert.ok(q.a >= 1 && q.a <= 99 && q.a % 5 !== 0);
        if (rung === 3) {
          assert.ok(q.a >= 3 && q.b >= 3 && q.exact >= 6 && q.exact <= 40);
          assert.equal(q.exact, q.op === '+' ? q.a + q.b : q.a - q.b);
          const [ra, rb] = [nearest(q.a, 5), nearest(q.b, 5)];
          assert.equal(q.op === '+' ? ra + rb : ra - rb, q.options[q.answerIndex], 'rounding first must give the right answer: ' + q.text);
          assert.ok(Math.abs(q.exact - q.options[q.answerIndex]) <= 1.5);
        }
      }
    });
  });
}

it('rung 3 asks an exact-benchmark sum at most one time in five', () => {
  const share = many(3).filter((q) => q.exact % 5 === 0).length / 20000;
  assert.ok(share > 0.05 && share <= 0.2, String(share));
});

it('builds a round from its plan', () => {
  const r = rng(5), plan = planRound(3, r), qs = buildRound(plan, r);
  assert.deepEqual(qs.map((q) => q.rung), plan);
  assert.deepEqual(buildRound(planRound(3, rng(9)), rng(9)), buildRound(planRound(3, rng(9)), rng(9)));
});

it('explains the strategy, not just the answer', () => {
  assert.equal(revealText({ rung: 1, a: 8, exact: 8, options: [5, 10, 15], answerIndex: 1 }), '3 from 5. 2 from 10.\n10 is nearest.');
  assert.equal(revealText({ rung: 2, a: 27, exact: 27, options: [20, 30, 40], answerIndex: 1 }), '7 from 20. 3 from 30.\n30 is nearest.');
  assert.equal(revealText({ rung: 3, a: 9, b: 7, op: '+', exact: 16, options: [10, 15, 20], answerIndex: 1 }), '9 is about 10.\n7 is about 5.\n10 + 5 = 15, so about 15.');
  assert.equal(revealText({ rung: 3, a: 20, b: 6, op: '-', exact: 14, options: [15, 20, 25], answerIndex: 0 }), '6 is about 5.\n20 − 5 = 15, so about 15.');
});

it('always puts the number between the lowest and highest choice, so the child has to judge', () => {
  for (const rung of [1, 2, 3]) {
    for (const q of many(rung)) {
      if (q.exact % STEPS[rung] !== 0) assert.ok(q.options[0] < q.exact && q.exact < q.options[2], `${q.text}: ${q.options}`);
    }
  }
});

it('never asks a sum with nothing to round', () => {
  assert.ok(poolFor(3).every((q) => q.a % 5 !== 0 || q.b % 5 !== 0));
});

it('shows a sum that lands on a benchmark as it is, without calling it an estimate', () => {
  assert.equal(revealText({ rung: 3, a: 3, b: 7, op: '+', exact: 10, options: [5, 10, 15], answerIndex: 1 }), '3 + 7 = 10.');
});
