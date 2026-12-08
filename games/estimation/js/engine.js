// Pure rules for Estimation: no DOM, storage, timers or Math.random. Names must be unique across this file, pictures.js and main.js.

export const ROUND_LENGTH = 10;
export const TOP_RUNG = 3;               // rungs built so far
export const WINDOW = 20;                // promotion looks at this many answers at the current rung
export const PROMOTE_RATE = 0.85;
export const PROMOTE_MIN_ROUNDS = 2;
export const DEMOTE_SHARE = 0.5;
export const DEMOTE_ROUNDS = 2;
export const GAP_DAYS = 21;
export const LOG_MAX = 200;

const isMap = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const clampRung = (n) => Math.min(TOP_RUNG, Math.max(1, n));

// ---- saved data ----

const BRACKETS = { '4-5': 5, '6-8': 7, '9-12': 10, '13+': 14 };
export function defaultsFor(player) {
  const p = isMap(player) ? player : {};
  const age = Number.isFinite(p.age) ? p.age : (BRACKETS[p.ageBracket] || 5);
  return { rung: clampRung(age <= 6 ? 1 : age <= 8 ? 3 : 5) };
}

const perRung = (x, max) => Object.fromEntries(Object.entries(isMap(x) ? x : {})
  .filter(([k, v]) => /^[1-9]\d?$/.test(k) && Number.isInteger(v) && v >= 0 && v <= max));

function normaliseTrack(raw, player) {
  const r = isMap(raw) ? raw : {};
  return {
    rung: Number.isInteger(r.rung) ? clampRung(r.rung) : defaultsFor(player).rung,
    recent: Array.isArray(r.recent) ? r.recent.filter((x) => typeof x === 'boolean').slice(-WINDOW) : [],
    bad: Number.isInteger(r.bad) && r.bad > 0 ? Math.min(r.bad, DEMOTE_ROUNDS) : 0,
    rounds: perRung(r.rounds, 1e6),
    best: perRung(r.best, ROUND_LENGTH),
    points: perRung(r.points, 3 * ROUND_LENGTH),   // How many? only
  };
}

export function normaliseSave(raw, player) {
  const r = isMap(raw) ? raw : {};
  return {
    v: 1,
    ...normaliseTrack(r, player),
    how: normaliseTrack(r.how, player),
    flash: clampFlash(isMap(r.flash) ? r.flash.structured : r.flash),   // older saves kept two times
    activity: r.activity === 'how' ? 'how' : 'about',
    last: /^\d{4}-\d\d-\d\d$/.test(r.last) && !Number.isNaN(Date.parse(r.last)) ? r.last : null,
    log: Array.isArray(r.log) ? r.log.filter(isMap).slice(-LOG_MAX) : [],
  };
}

// 'about' lives at the top of the save, 'how' under .how; both are moved by afterRound and setRung.
export const trackOf = (save, activity) => (activity === 'how' ? save.how : save);
export function putTrack(save, activity, track) {
  if (activity !== 'how') return track;
  const { last, ...how } = track;
  return { ...save, how, last: last || save.last };
}

// A long break: start one rung lower. Stamps `last` so it happens once.
export function applyGap(save, today) {
  if (!save.last || (Date.parse(today) - Date.parse(save.last)) / 864e5 < GAP_DAYS) return save;
  const lower = (t) => ({ ...t, rung: clampRung(t.rung - 1), recent: [], bad: 0 });
  return { ...lower(save), how: lower(save.how), last: today };
}

// ---- rounds and the ladder ----

export function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// The rung of each of the ten questions: 7 current, 3 from the one or two rungs below.
export function planRound(rung, rng) {
  const below = [rung - 1, rung - 1, rung - 2].map((r) => (r >= 1 ? r : Math.max(1, rung - 1)));
  return shuffle([...Array(ROUND_LENGTH - below.length).fill(rung), ...below], rng);
}

// results: [{ rung, ok, points? }] for the round just finished. Returns { save, moved: 1 | 0 | -1 }.
export function afterRound(save, results, today) {
  const rung = save.rung;
  const mine = results.filter((x) => x.rung === rung).map((x) => !!x.ok);
  const score = results.filter((x) => x.ok).length;
  const poor = mine.length > 0 && mine.filter(Boolean).length / mine.length <= DEMOTE_SHARE;
  const next = {
    ...save,
    recent: [...save.recent, ...mine].slice(-WINDOW),
    bad: poor ? save.bad + 1 : 0,
    rounds: { ...save.rounds, [rung]: (save.rounds[rung] || 0) + 1 },
    best: { ...save.best, [rung]: Math.max(save.best[rung] || 0, score) },
    last: today,
  };
  if (results.some((x) => x.points !== undefined)) {
    const points = results.reduce((sum, x) => sum + x.points, 0);
    next.points = { ...save.points, [rung]: Math.max(save.points[rung] || 0, points) };
  }
  const up = rung < TOP_RUNG && next.rounds[rung] >= PROMOTE_MIN_ROUNDS && next.recent.length >= WINDOW
    && next.recent.filter(Boolean).length >= PROMOTE_RATE * WINDOW;
  const down = !up && rung > 1 && next.bad >= DEMOTE_ROUNDS;
  const moved = up ? 1 : down ? -1 : 0;
  return { save: moved ? setRung(next, moved) : next, moved };
}

export function setRung(save, delta) {
  return { ...save, rung: clampRung(save.rung + delta), recent: [], bad: 0 };
}

// The level buttons on the start page. Going up in How many? eases a short flash, as moving up by play does.
export function pickLevel(save, activity, level, today) {
  const track = trackOf(save, activity), delta = level - track.rung;
  if (!delta) return save;
  const next = { ...putTrack(save, activity, setRung(track, delta)), last: today };
  return activity === 'how' && delta > 0 ? { ...next, flash: afterPromotion(next.flash) } : next;
}

export function pushTrial(save, entry) {
  return { ...save, log: [...save.log, entry].slice(-LOG_MAX) };
}

// ---- About how much? ----

export const STEPS = { 1: 5, 2: 10, 3: 5 };   // gap between the benchmarks offered at each rung
const BENCH_SHARE = 0.18;                     // sums that land exactly on a benchmark are too easy: keep them rare
const nearestTo = (x, step) => Math.round(x / step) * step;
const span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const POOLS = {};
export function poolFor(rung) {
  if (POOLS[rung]) return POOLS[rung];
  let pool;
  if (rung === 3) {
    pool = [];
    for (const a of span(3, 39)) for (const b of span(3, 39)) for (const op of ['+', '-']) {
      const sign = op === '+' ? 1 : -1, exact = a + sign * b, best = nearestTo(exact, 5);
      // rounding each number first must give the same answer, or the taught strategy would be marked wrong
      if (a % 5 === 0 && b % 5 === 0) continue;   // nothing to round
      if (exact < 6 || exact > 40 || Math.abs(exact - best) > 1.5 || nearestTo(a, 5) + sign * nearestTo(b, 5) !== best) continue;
      pool.push({ text: `${a} ${op} ${b}`, a, b, op, exact });
    }
  } else {
    const numbers = rung === 1 ? span(3, 39) : span(1, 99);
    pool = numbers.filter((n) => n % 5 !== 0).map((n) => ({ text: String(n), a: n, exact: n }));
  }
  return (POOLS[rung] = pool);
}

// The answer's position is picked first, then a question that fits it: no option below 0, and the number between the end options
// (otherwise the end tile next to it is the answer without any judging).
export function buildAbout(rung, rng, used = new Set()) {
  const step = STEPS[rung], slot = Math.floor(rng() * 3);
  let pool = poolFor(rung).filter((q) => {
    const best = nearestTo(q.exact, step);
    return !used.has(q.text) && best >= slot * step && (slot !== 0 || q.exact >= best) && (slot !== 2 || q.exact <= best);
  });
  if (rung === 3) { const onBench = rng() < BENCH_SHARE; pool = pool.filter((q) => (q.exact % step === 0) === onBench); }
  const q = pool[Math.floor(rng() * pool.length)];
  used.add(q.text);
  const low = nearestTo(q.exact, step) - slot * step;
  return { ...q, rung, options: [low, low + step, low + 2 * step], answerIndex: slot };
}

export function buildRound(plan, rng) {
  const used = new Set();
  return plan.map((rung) => buildAbout(rung, rng, used));
}

// The reveal teaches the strategy: round first, then work it out.
export function revealText(q) {
  const best = q.options[q.answerIndex];
  if (q.rung !== 3) {
    const low = q.a - (q.a % STEPS[q.rung]), high = low + STEPS[q.rung];
    return `${q.a - low} from ${low}. ${high - q.a} from ${high}.\n${best} is nearest.`;
  }
  const sign = q.op === '-' ? '−' : '+';
  if (q.exact === best) return `${q.a} ${sign} ${q.b} = ${best}.`;
  const [ra, rb] = [nearestTo(q.a, 5), nearestTo(q.b, 5)];
  const rounded = [[q.a, ra], [q.b, rb]].filter(([n, r]) => n !== r).map(([n, r]) => `${n} is about ${r}.\n`).join('');
  return `${rounded}${ra} ${sign} ${rb} = ${best}, so about ${best}.`;
}

// ---- How many? ----

export const TIMING = { start: 1500, floor: 600, ceiling: 3000 };   // ms the dots show; guesses to tune with the children
export const LOOK_DELAY_MS = 300;
export const MASK_MS = 250;                   // a jumble of dots, so there is no after-image left to count
const FAST_MS = 3000, STEADY_MS = 5000;       // answer times worth 3 and 2 points
// The number of dice is fixed per level, so the layout never narrows down the answer.
const HOW_RUNGS = {
  1: { counts: [2, 6], dice: 1, layouts: ['dice', 'frame'] },
  2: { counts: [3, 10], dice: 2, layouts: ['dice', 'dice', 'frame'] },
  3: { counts: [7, 15], dice: 3, layouts: ['dice', 'dice', 'frame'] },
};
const pick = (list, rng) => list[Math.floor(rng() * list.length)];

// k die faces adding up to n.
function splitDice(n, k, rng) {
  const out = [];
  for (let left = n, rest = k - 1; rest >= 0; rest--) {
    const face = pick(span(Math.max(1, left - 6 * rest), Math.min(6, left - rest)), rng);
    out.push(face);
    left -= face;
  }
  return shuffle(out, rng);
}

// Four neighbouring counts, all inside the level, picked before the answer: otherwise some sets give it away
// ("6 7 8 9" when the level stops at 6). A count may repeat: ruling the last one out would be a clue.
function buildHowMany(rung, rng) {
  const { counts: [lowest, highest], dice, layouts } = HOW_RUNGS[rung];
  const first = pick(span(lowest, highest - 3), rng), options = span(first, first + 3);
  const n = pick(options, rng);
  const layout = pick(layouts, rng);
  const q = { rung, n, text: String(n), layout, options, answerIndex: n - first };
  return layout === 'dice' ? { ...q, dice: splitDice(n, dice, rng) } : q;
}

export const buildHowRound = (plan, rng) => plan.map((rung) => buildHowMany(rung, rng));

export function regroupText(q) {
  const { n, layout } = q;
  if (layout === 'dice' && q.dice.length > 1) return `${n} = ${q.dice.join(' + ')}`;
  if (n <= 5) return `There were ${n}.`;
  if (layout === 'dice') return `${n} = 3 + 3`;
  const first = n > 10 ? 10 : 5;
  return `${n} = ${first} + ${n - first}`;
}

function clampFlash(ms) {
  return Number.isFinite(ms) ? Math.round(Math.min(TIMING.ceiling, Math.max(TIMING.floor, ms))) : TIMING.start;
}
// streak: right answers in a row, counting this one
export function nextFlash(ms, correct, streak) {
  if (!correct) return clampFlash(ms * 1.2);
  return streak >= 3 ? clampFlash(ms * 0.85) : ms;
}
export const afterPromotion = (ms) => Math.max(ms, Math.round((ms + TIMING.start) / 2));

// ms: from the choices appearing to the tap. A second look gives time to count, so it is worth one.
export function pointsFor(ok, ms, replayed) {
  if (!ok) return 0;
  if (replayed) return 1;
  return ms <= FAST_MS ? 3 : ms <= STEADY_MS ? 2 : 1;
}

// mulberry32: the page uses it only for ?seed= (the browser test); tests use it to replay a failure.
export function seededRng(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
