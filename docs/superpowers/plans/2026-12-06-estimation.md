# Estimation Implementation Plan (v3)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement this plan task-by-task. **Do not start until Rob has approved the design** (`../specs/2026-12-06-estimation-design.md`, v3).

**Goal:** A seventh game, **Estimation**, whose spine is **About how much?**: estimating numbers and calculations, from "8 is nearest to 10" at age 5 to "96 x 5 is about 500" at 8-9. Two supporting activities: **How many?** (flashed quantities) and **Where does it go?** (number line). Built one PR at a time; the first PR is the smallest game a child can play, and it is the estimation spine, not the dot flash.

**Architecture:** `games/estimation/` built like Money. JS files joined by `build.sh` in this order: `engine.js` (pure rules and generators, takes an `rng`, no DOM/timers/storage/`Math.random`), `pictures.js` (SVG strings drawn by code), `main.js` (screens, timers). No dependencies.

**Tech stack:** vanilla JS (ES modules in source, bundled to one classic script), `node --test`, Playwright (`playwright-core`) over the built page.

**What changed since v2:** estimation became the spine (Rob's decision); the plan is reordered so the first playable game is About how much? rungs 1-3 (no flash machinery needed); bridge rungs were added before the 96 x 5 rung; promotion uses a rolling 20-question window with interleaving; Look again, a trial log and a probe were added; Which has more? is parked.

**Baseline to take on the day:** `node --test games/*/tests/*.test.js` on current `master`. **Always start from `origin/master`** (the session this was written in was on `feature/hints-switch` and had no Money game).

**Not run yet:** nothing in this plan has been run. Code in this plan is a skeleton; run it before trusting it.

---

## Rules for every task

1. **Bundler rules** (from Money's plan): `build.sh` strips `import` lines and the word `export`; every top-level name must be unique across `engine.js`, `pictures.js` and `main.js`; single-statement imports; no new JS files without adding them to the list in `build.sh`; `engine.js` imports nothing. `main.js` keeps state in top-level `let`s.
2. **Do not commit `docs/` by hand.** CI rebuilds and commits it. Run `bash build.sh` to prove the build, then `git checkout -- docs && git clean -fd docs`.
3. **Seeded randomness in tests** with the `rng(seed)` helper (mulberry32, as in Maths' and Money's tests). A failure names its seed.
4. **STOP gates**: Task 0, the end of PR 1, and the pool audits. Show Rob what was produced; do not commit past the gate until he says yes.
5. **Content rules:** no emoji, no countdown while answering, no leaderboards, no read-aloud, no mascot, no scores beyond the 10 squares and a personal best, no outbound links; right/wrong never by colour alone; voice short and warm.
6. **Hidden info stays hidden.** Before the child answers, no text, `aria-label`, `title`, `alt` or `data-*` may contain the correct choice, the exact result, or the target position. The play-test asserts it.
7. **Timers live in `main.js`; constants live in `engine.js`.**
8. **Mid-build questions**: settle by choosing the smallest option, log it in `docs/plans/2026-12-06-estimation-build-log.md`, tell Rob afterwards. Paint, name, timings, ladder order, thresholds and anything pedagogical are Rob's.
9. Commit after every task; conventional commits with scope `estimation`; end each message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
10. Run `node --test games/*/tests/*.test.js` before every commit.

---

## PR 0/1: Wire it in, and About how much? rungs 1 to 3

### Task 0: Spike: hub fit, paint, name (**STOP gate 0**)

1. `git fetch && git worktree add ../kids-games-estimation -b feature/estimation origin/master`. Work only there.
2. Baseline tests; create the build log with the number and date.
3. Temporarily add a seventh fake tile to `hub.html` (copy Money's tile; `--others` +1; existing paint) and run Money's hub checks (or a throwaway script) at 360x640, 390x844, 768x1024, 1280x720, 844x390, Day and Dusk. Record what scrolls or clips.
4. **Paint:** tokens.css has yellow, orange, red, blue, green, purple, pink; six games use six; yellow is also the press/current colour (`kg-iconbtn:active`, current player card, `kg-hold`), and Money's coins are yellow. A new game needs an **eighth** paint. Produce a swatch sheet of 3-4 candidate hues with Day and Dusk values and contrast ratios (>= 4.5:1 on the ground, both themes) next to the seven.
5. **STOP.** Ask Rob: name (default Estimation), paint, and if the hub does not fit: shrink tiles, or something else. Revert the temporary hub edit.
6. Commit only the design, plan and build log: `docs: Estimation design, plan and build log`.

### Task 1: Wire the game into the build, empty

Copy Money's Task 1 (`git show origin/master:docs/plans/2026-11-18-money.md`, Task 1) with these substitutions: game folder `games/estimation/`, page id `estimation`, prefix `ES_`, body `data-paint="<chosen>"`, output `docs/estimation.html`, app root `<div id="es-app">`.

Places to touch (verify line numbers; they move): `build.sh` header comment, preflight game list, a tests block, a new `BUILD 7` block (copy BUILD 6 with `ES_` variables and its three post-checks), `_cleanup` variables, the "Build complete" list, the release `FILES` array and `zip` line; `.github/workflows/ci.yml` `games="... estimation"`; README games list; PRODUCT.md; and `<li><span>Estimation</span><span>Ages 5+</span></li>` in the grown-ups guide in `shared/shell.html`.

Create `games/estimation/tests/package.json` (`{ "type": "module" }`) and a minimal `play-test.mjs` (opens `docs/estimation.html`, title, shell bar, clean console) **in this task**: CI runs a play-test for every listed game.

Verify: `bash build.sh` lists `docs/estimation.html`; open it; `git checkout -- docs && git clean -fd docs`.
Commit: `build(estimation): add Estimation as a seventh game (empty)`.

### Task 2: Pool audit script (**STOP gate 1**)

**File:** `tools/estimation-pool.mjs` (a throwaway-quality script, kept in the repo for later rungs).

For About how much? rungs 1, 2 and 3 enumerate **every candidate question** under the design's rules and print pool sizes and ten sample questions per rung:
- Rung 1: n in 1..40, n not a multiple of 5; nearest benchmark (step 5); three consecutive benchmark options; pool counts (n, correct slot) so each correct slot (low/middle/high) is reachable.
- Rung 2: n in 1..99, n mod 10 != 0 and != 5; step 10.
- Rung 3: sums and differences with operands 1..39, result 6..40, `exact mod 5 != 0` for at most 20% of the pool, operands non-zero; the **strategy rule**: round each operand to the nearest multiple of 5 (operands whose remainder mod 5 is 0 stay), combine them, and the result must equal the nearest benchmark (step 5) to the exact result; exact within 0.3 x step (1.5) of that benchmark.
Print: count per rung, share of exact = benchmark, count per correct slot.

**STOP:** if rung 1 or 2 has fewer than 60 distinct questions or rung 3 fewer than 150, show Rob and rework the rule (for example widen operand range, allow 0.4 x step) before any generator is written. Record the numbers in the build log. (The adversarial review found only ~66 usable add-within-20 questions under a stricter rule; this gate exists because of that.)

Commit: `test(estimation): pool audit for About how much? rungs 1-3`.

### Task 3: Engine core: ladder, promotion, saves, trial log

**Files:** `games/estimation/js/engine.js`, `tests/engine.test.js`, `tests/save.test.js`. Add `js/engine.js` to the file list in `build.sh`.

Constants (one exported block; all names unique): `ROUND_LENGTH = 10`, `WINDOW = 20`, `PROMOTE_RATE = 0.85`, `PROMOTE_MIN_ROUNDS = 2`, `DEMOTE_AT = 5`, `DEMOTE_ROUNDS = 2`, `INTERLEAVE = 3` (of 10, from lower rungs), `GAP_DAYS = 21`, `LOG_MAX = 200`, `ACTIVITIES = ['aboutmuch', 'howmany', 'line']`, `LADDER_LEN = { aboutmuch: 3, howmany: 0, line: 0 }` (grows as rungs are built).

Functions (pure):
- `defaultsFor(player)`: starting rung by age (<=6: 1, 7-8: 3, 9+: 5), clamped to each activity's built rungs.
- `normaliseSave(raw, today)`: never throws on garbage (null, string, array, nested junk); returns the 4.11 shape; clamps rungs into `1..LADDER_LEN`; drops unknown keys; caps `log` at `LOG_MAX` and `recent` at `WINDOW`; **applies the gap rule**: if `last` is `GAP_DAYS` or more before `today`, every started activity's rung is `max(1, rung - 1)` and `recent` clears.
- `planRound(activity, rung, rng)`: returns an array of 10 `{ rung }` slots: 7 at `rung`, 3 spread over `rung - 1` and `rung - 2` (floored at 1; if `rung === 1` all 10 are rung 1), shuffled with `rng`.
- `afterRound(state, currentRungCorrect, currentRungTotal)`: pure. Appends the current-rung results to `recent` (kept to `WINDOW`), increments `rounds`, then: if `rounds >= PROMOTE_MIN_ROUNDS` and `recent.length >= WINDOW` and the share correct >= `PROMOTE_RATE` -> rung + 1 (not past `LADDER_LEN`), clear `recent`, reset `rounds` for the new rung; else if this round's current-rung score is <= `DEMOTE_AT`/10 for `DEMOTE_ROUNDS` rounds in a row -> rung - 1 (min 1), clear `recent`; else no move. Returns the new state.
- `trialEntry({ t, activity, rung, ok, ms, dist, exact, replay })` and `pushTrial(log, entry)` (caps at `LOG_MAX`).
- `recordBest(save, activity, rung, score)`.

Tests (failing first): the ladder moves up only with both the rate and the minimum rounds; 8/10 once does not promote; 17/20 over two rounds does (0.85); two rounds <= 5/10 demote; never below 1 or above the top; a mid score resets the bad-round counter; `planRound` returns 10 slots, 7 current when rung >= 2, all 10 when rung = 1, never a rung < 1; `normaliseSave` never throws on 200 garbage inputs (copy Money's tests: `git show origin/master:games/money/tests/save.test.js`); the gap rule drops one rung at 21 days and not at 20; `pushTrial` caps at 200.

Commit: `feat(estimation): ladder, promotion, saved data and trial log`.

### Task 4: About how much? generators, rungs 1 to 3

**File:** `engine.js` (add), `tests/aboutmuch.test.js`.

`buildAbout(rung, rng, prev)` returns `{ rung, kind, question: { text parts }, exact, options: [a, b, c], answerIndex, working }`. All three options are **consecutive benchmarks** low to high; `answerIndex` is chosen first (uniformly from 0..2, then constrained so the neighbours stay >= 0 and, if the correct benchmark is 0 or at the top of the range, the slot is forced) and the options built around it.
- Rung 1: n in 1..40, n not a multiple of 5; nearest benchmark (step 5); `working = { type: 'line', n, lo, hi }`.
- Rung 2: n in 1..99, not ending in 0 or 5; step 10; `working = { type: 'line', n, max: 100 }`.
- Rung 3: a +/- b by the strategy rule from Task 2; step 5; `working = { type: 'round', parts: [[a, ra], [b, rb]], op, result }`, rendered as "9 is about 10, 7 is about 5, so about 15".
No question twice in a round; no more than 2 in a row with the same answer slot.

Tests: over 20,000 seeded rounds per rung: every question satisfies the rung's rules from Task 2; options consecutive and ascending; `answerIndex` low/middle/high each 33% +-3%; exact result is a benchmark in <= 20% (rung 3); strategy rule holds for every rung-3 question (replay the rounding); the correct option is always the nearest benchmark to `exact`; a sampler that replays "always the middle option" scores 33% +-3% and "always the largest" 33% +-3%; pool of distinct questions reached is >= the audit's number.

Commit: `feat(estimation): About how much? rungs 1-3`.

### Task 5: Pictures for the reveal

**File:** `pictures.js`, `tests/pictures.test.js`. `lineSvg({ n, max, marks })` draws a 0-max line, benchmarks as ticks, the number as a filled marker (shape differs from ticks; not colour alone), no `<text>` in the SVG: numerals are written in HTML under the SVG so the page font and size rules apply. Tests: only `path rect circle g line`; marker count; no leak of the answer in `aria-label`/`data-*`.

Commit: `feat(estimation): reveal pictures`.

### Task 6: Screens

**Files:** `index.html`, `css/style.css`, `js/main.js`. Mirror Money's three screens (`git show origin/master:games/money/index.html`, `main.js`): `kg-screen`, `kg-wrap`, `kg-title`, `kg-dock`, `kg-hud`, `kg-squares`, `kg-btn`, `kg-tile`.

- **Settings:** activity tiles (only About how much? is playable in PR 1; the other two are not shown until built), sticky Play dock. No level control.
- **Game (About how much?):** the question large; **three** answer tiles (>= 88 px) low to high; tap: right = tick, `sfx('right')`, 600 ms, next; wrong = `sfx('wrong')`, mark the right tile (tick plus dashed keyline), show the `working` reveal in text and picture, child taps Next. Progress squares fill on right answers only. The response time is measured from when the tiles appear (`performance.now()`).
- **Round flow:** at round start read the save (`normaliseSave(raw, today)`), `planRound`, build each question from its slot's rung; on finish `afterRound`, append trial entries (`dist`, `exact`, `replay=false`), `recordBest`, save, `KidsGames.recordSession('estimation')` (not on Stop).
- **Results:** squares, best, grown-up line "About how much? rung 2 of 3", small **Easier / Harder** buttons (+/- 1 within the built range; they also clear `recent`), and on a promotion "Next time: a little harder".
- `?seed=<n>` seeds the rng (play-test only); otherwise `Math.random`. `say()` only after the answer.
- 360x640: no scroll on settings, game, results; answer tiles and Next in the lower half; also 844x390.

Verify by hand: `bash build.sh`; open `docs/estimation.html`; play a round; Dusk and Calm. `git checkout -- docs && git clean -fd docs`.
Commit: `feat(estimation): About how much? screens`.

### Task 7: The built-page play-test

**File:** `games/estimation/tests/play-test.mjs`. Mirror Money's header and helpers (`git show origin/master:games/money/tests/play-test.mjs`): `playwright-core`, `PLAYWRIGHT_CORE`, `BROWSER_CHANNEL`, `PAGE`, `check()`, an init script seeding `kidsgames_players` and `kidsgames_activePlayer`, 360x640 as a 5-year-old, collected `pageerror`/console errors.

Checks:
1. Loads clean; settings fits 360x640; Play starts.
2. With `?seed=7`, import `planRound`/`buildAbout` from source, compute expected answers, play a whole round by tapping the expected tile: squares fill; results appear.
3. A wrong tap shows the reveal and the marked right tile, does not fill a square; Next works.
4. **Hidden info:** while a question is open, no element's text/`aria-label`/`title`/`data-*` marks the correct tile or states the exact result.
5. Tiles are ascending low to high on every question; three tiles.
6. Results: the grown-up line, Easier/Harder change the stored rung, bad stored data (`kidsgames_estimation_<name>` = junk) does not crash.
7. A seeded save with `last` 25 days ago starts one rung lower.
8. Settings, game, results fit 360x640 and 844x390; Day and Dusk.
9. Hub tile exists and links (after Task 8).

Commit: `test(estimation): built-page play-test`.

### Task 8: Hub, paint, docs

- **Paint:** the chosen eighth paint in `shared/tokens.css` (Day and Dusk values from the Task 0 swatches) and one `DESIGN.md` entry; contrast-checked both themes.
- **Hub:** a tile in `hub.html` (copy Money's block; `data-game="estimation"`; `--others` +1) and `<symbol id="m-estimation">` in `shared/shell.html`: a simple mark drawn in code. Layout per Rob's Gate 0 decision.
- README, PRODUCT.md lines; extend the play-test hub check to all viewports.

Commit: `feat(estimation): hub tile, paint and docs`.

### Task 9: Review and wrap-up (**STOP gate 2: the children play it**)

1. `/code-review` the branch; fix what is real.
2. Open the PR; wait for CI green.
3. **STOP.** Rob plays with the children (the twins and the niece, rungs by age) and reports: could they read the question, did they understand "nearest", did the reveal teach the strategy, did anyone just calculate? Record in the build log. Tune thresholds from what he sees. This plan never merges.

---

## PR 2: How many? rungs 1 to 3 (the flash)

Plan in detail at the start of the PR in the light of Gate 2. Scope:
- Engine: `cellsFor(layout, n)` (frame 2x5 top row first; bar of 10 with a gap after 5; dice 1-6), `regroup(n)` ("7 = 5 + 2"; null for n <= 5), `buildHowMany(rung, rng, prev)` (4 choices: count +-1/+-2, distinct, >= 1; no repeated count; layout fits the count), `nextFlash(ms, family, correct, streak)` (shrink 15% after 3 right; grow 20% after a wrong; clamp; integer) and `afterPromotion(ms, family)` (half way back to `start`). `scatterCells(n, rng)` and grouped scatter for rung 3 (rejection sampling, minimum spacing, margin).
- Constants: `TIMING = { structured: { start: 1500, floor: 600, ceiling: 3000 }, scatter: { start: 1000, floor: 500, ceiling: 1500 } }`, `LOOK_DELAY_MS = 300`, `MASK_MS = 150`.
- Screen: the **Look** button, the flash, the mask, then four tiles; **Look again** (one free replay per question, logged `replay: true`, no timing change, no wrong answer); wrong = regrouped counters and the text. `?flash=<ms>` override for the play-test only.
- Tests: `cellsFor`, `regroup`, `nextFlash` (monotone, clamped), 20,000-session fairness (answer position 25% +-3%, never repeat a count, dice only <= 6), no leaked count in the picture markup; play-test: whole round by seed, hidden-info check, **the picture never appears without a tap on Look**, choices are not visible before the flash ends (poll at `flash - 200 ms`), Look again appears once and works.
- Results show "Looked for 1.2 s" in the grown-up line.
**STOP:** Rob tunes `TIMING` with the children on the real tablet.

## PR 3: About how much? rungs 4 to 7 (the bridges)

Each rung starts with an extension of `tools/estimation-pool.mjs` and a pool gate (>= 150 distinct questions, stop and rework with Rob if not):
- **4** sums/differences within 100, step 10, operands not ending in 5, strategy rule (round each to ten);
- **5** doubles and halves of two-digit numbers (round the number, double or halve, nearest benchmark of step 10; rule holds);
- **6** two-digit x 5 or x 10 (round the two-digit number to ten; x10 then half for x5; benchmark step 50 for x5, 100 for x10 where needed so the rule holds);
- **7** nearest hundred of one number 1-999.
Reveals per the design table. `LADDER_LEN.aboutmuch = 7`. Tests as Task 4 per rung; the strategy rule is replayed on every generated question.

## PR 4: Where does it go? rungs 1 to 5

`buildLine(rung, rng)`: `{ min: 0, max: 10|20|50|100, marks, target }`, targets exclude landmarks; `isHit(target, tap, span)` at 8% of the span; the percent error goes in the trial log. The line row is a tall touch target (the whole row, not thin hit boxes); the child's marker and, on a miss, the true spot (a different shape). Tests: 20,000 trials; targets spread (no tenth of the line < 5% or > 20% of targets); "always tap the middle" <= 15%; boundaries of `isHit`. Play-test: the exact x for a seeded target is right; the far end misses and reveals; fits 360x640.

## PR 5: About how much? rungs 8 to 10, the strategy screens

- **Two-step "build the estimate"** screen for rungs 8 and 9: step A, tap the friendly number for the awkward factor (three options 10 apart, or 100 apart for rung 9; correct is nearest); step B, tap the product of the friendly pair (three options). The reveal shows both steps: "96 is about 100. 100 x 5 = 500." Scoring: one point if both are right; a wrong A still shows B so the child sees the process.
- Rung 10: three-digit sums/differences, step 100 or 50 (decide by the pool audit).
- Pool audits (>= 150; two-step rungs also need a check that the rounding of A makes B's answer the nearest to the exact product: **this is the 96 x 5 trap check**).
- **Gut-mode experiment** `?hide=1`: for About how much? rungs 3+, show the sum for 4000 ms (floor 1500) before the tiles; adaptive like the flash; logged. Rob tries it with the children before it becomes a setting.
- `LADDER_LEN.aboutmuch = 10`.

## PR 6: Probe, How many? rungs 4 to 8, Where does it go? 6 to 7, parked items

- **Probe:** a fixed 10-question set from rungs above the child's current, no feedback, offered about every six weeks (a quiet tile on the settings screen after 42 days), results stored as a series in the save; shown on the grown-up line as "probe: 6/10 (was 4/10)". The only measure of transfer.
- How many? rungs 4-8 (two ten-frames, scatter to 20, arrays, buckets, rows x columns); Where does it go? rung 6 ("5 x 20 on 0-100") and 7 (0-1000).
- Parked: **Which has more?**, fractions on a line, slow-flash switch, data export.

---

## Scaling over months

- At one round a week a promotion takes at least two rounds (about 2-4 weeks), so rung 5 is around month 3 to 5 and a full ten-rung ladder is a year or more. Check the real pace at each Gate: a child who has spent more than 8 rounds at a rung (`rounds` in the save) means it is too hard or the rule is too strict; a child promoted at every two rounds means the rung is too easy.
- Keep three rungs ahead of the strongest child on each activity; when a child gets within three of the top, draft the next batch with Rob before building.
- Interleaving and the 21-day drop are in PR 1, so regression and gaps are handled from the start.

## Self-check against the reviews

| Finding | Where handled |
|---|---|
| Estimation is only the last thing built (persona: parent) | Spine first: PR 1 is About how much? |
| No bridge to 96 x 5 (teacher, sceptic, designer) | Rungs 5-7 bridges; rungs 8-9 two-step (PR 3, PR 5) |
| "Middle answer is always right" (child persona) | Correct slot balanced low/middle/high, audited (Task 4) |
| Calculate-then-pick (sceptic) | `exact` flag in the trial log; `?hide=1` gut-mode experiment (PR 5) |
| Promotion on luck (designer) | 85% of the last 20 and two rounds (Task 3) |
| Interleaving, gap drop (designer) | `planRound`, `normaliseSave` gap rule (Task 3) |
| Measurement of whether it works (sceptic) | Trial log (Task 3), probe (PR 6) |
| Distracted child, no replay (children) | Look again (PR 2) |
| Rounding strategy contradicts reveal / pool too small (adversarial) | Strategy rule plus pool audit gates (Task 2, PR 3, PR 5) |
| No free paint; hub may not fit (adversarial) | Task 0 and Task 8 |
| Dot comparison weakest evidence (sceptic, teacher) | Which has more? parked |
| First PR too fat (ponytail) | PR 1 has no flash machinery |

## What this plan does not settle
The ladder order and age bands (guesses, unverified against the curriculum), the thresholds, the flash timings (PR 2 gate), whether children estimate or calculate (the log and the gut-mode experiment), the paint and name, whether the hub fits, and whether strategy reveals teach the strategy (nothing in the research says they do).
