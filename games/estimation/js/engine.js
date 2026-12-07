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

export function normaliseSave(raw, player) {
  const r = isMap(raw) ? raw : {};
  return {
    v: 1,
    rung: Number.isInteger(r.rung) ? clampRung(r.rung) : defaultsFor(player).rung,
    recent: Array.isArray(r.recent) ? r.recent.filter((x) => typeof x === 'boolean').slice(-WINDOW) : [],
    bad: Number.isInteger(r.bad) && r.bad > 0 ? Math.min(r.bad, DEMOTE_ROUNDS) : 0,
    rounds: perRung(r.rounds, 1e6),
    best: perRung(r.best, ROUND_LENGTH),
    last: /^\d{4}-\d\d-\d\d$/.test(r.last) ? r.last : null,
    log: Array.isArray(r.log) ? r.log.filter(isMap).slice(-LOG_MAX) : [],
  };
}

// A long break: start one rung lower. Stamps `last` so it happens once.
export function applyGap(save, today) {
  if (!save.last || (Date.parse(today) - Date.parse(save.last)) / 864e5 < GAP_DAYS) return save;
  return { ...save, rung: clampRung(save.rung - 1), recent: [], bad: 0, last: today };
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

// results: [{ rung, ok }] for the round just finished. Returns { save, moved: 1 | 0 | -1 }.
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
  const up = rung < TOP_RUNG && next.rounds[rung] >= PROMOTE_MIN_ROUNDS && next.recent.length >= WINDOW
    && next.recent.filter(Boolean).length >= PROMOTE_RATE * WINDOW;
  const down = !up && rung > 1 && next.bad >= DEMOTE_ROUNDS;
  const moved = up ? 1 : down ? -1 : 0;
  return { save: moved ? setRung(next, moved) : next, moved };
}

export function setRung(save, delta) {
  return { ...save, rung: clampRung(save.rung + delta), recent: [], bad: 0 };
}

export function pushTrial(save, entry) {
  return { ...save, log: [...save.log, entry].slice(-LOG_MAX) };
}
