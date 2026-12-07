# Estimation: seeing and estimating

Status: **APPROVED by Rob 2026-12-06** (v3). Decisions made at approval: name **Estimation** (the hub tiles are plain descriptive names; "Quick Look" did not say what the game does); paint **teal** (Day #00758A with white text, Dusk #35D0DC with ink text); the hub fits seven tiles; **Look again is on**; the gut-mode experiment waits for PR 5. Nothing built yet.
v1 -> v2: adversarial and ponytail reviews. v2 -> v3: a scaling question and a five-persona review (teacher, sceptical researcher, parent, two children, progression designer), then Rob's decision that **the estimation stretch lives inside Estimation**.
Research: `2026-12-06-estimation-research.md` (search summaries only; no primary paper read). Plan: `../plans/2026-12-06-estimation.md`.

## 1. Why

Rob's children (5y9m, Year 1, UK) did perceptual subitising at school. Rob wants practice that makes the gut answer automatic: the rough "about 500" for 96 x 5 before calculating. The destination is **estimating the result of calculations at about 8-9**. The route starts at seeing quantities at a glance, then benchmark sense, then rounding, then products.

Rob's reasoning for putting it here and not in Maths: estimation is not really a "maths" skill in the sums sense, and it is of limited use without knowing how to do the sums; it is a sense of size. Maths stays exact.

## 2. Goals / non-goals / anti-goals

Goals
- Three activities, in order of importance: **About how much?** (the spine: estimating numbers and calculations), **How many?** (flashed quantities: the gut-sense foundation), **Where does it go?** (number line).
- A ladder of rungs per activity that keeps finding "slightly harder" for at least a year of weekly play, ending (About how much?) at estimating two-digit and three-digit products.
- Honest about evidence: it is *practice*. It does not claim transfer. It keeps enough data (4.9) to tell whether it works.
- House rules: tap only, 360x640, no mascot, no read-aloud, one paint, nothing counts down while answering, no streak loss.

Non-goals (v1): typed answers, audio, leaderboards, data export, anything in Maths, "Which has more?" (parked: weakest evidence), fractions on the line, three-digit-by-two-digit products.

Anti-goals
- A flash-card timer test; any penalty for being slow.
- Estimation questions whose natural strategy gives a wrong "right answer" (the 96 x 5 trap).
- Teaching "estimate = exact answer, rounded". Reveals show the *strategy*, not just the exact answer.
- A multiple-choice layout a child can beat without the skill (always middle, always biggest).

## 3. What the research gives and does not

- Flash length for children: no solid value (2-3 s classroom, ~1 s Scottish guide, 150 ms adult labs). Timings are tunable guesses.
- Number-line estimation has the best evidence (r~0.44 with maths; board-game gains held ~9 weeks); causal transfer unproven. Dot comparison: mixed, and no effect in grades 3-4. Subitising/flash training: transfer unproven; Number Race did not generalise.
- Under-8s estimate mostly by "sense of magnitude"; rounding arrives around grades 4-5. So About how much? starts with benchmarks and builds rounding in small steps. **No evidence found** for teaching estimation strategies in a solo app, or at ages 5-7; strategy reveals are plausible design, not proven.
- Elaborated feedback beats tick/cross only (meta-analysis, mostly adults).
- Unverified (from memory): Year 1-2 national curriculum wording; the age bands attached to rungs in 4.2. Check gov.uk and with a teacher before relying on them.

## 4. Design

### 4.1 Shape
Settings -> play -> results (as Money). Settings: three activity tiles and a Play dock; **no level control**: the game places each child on a rung per activity (4.7), and the results screen has small Easier / Harder buttons so nothing is locked. A round is 10 questions; progress is 10 hopscotch squares; a wrong answer reveals, the child taps Next. Pure rules in `engine.js` (seeded rng, no DOM/timers/storage); `main.js` does screens and timers. All tunable numbers live in one constants block.

### 4.2 About how much? (the spine)

Three choices every time: **three consecutive benchmark values shown low to high; the right one is the low, middle or high option equally often** (audited). Untimed by default (4.6 has the experiment). The reveal always shows the *strategy*.

| Rung | Question | Example | Strategy shown on the reveal | Realistic age |
|---|---|---|---|---|
| 1 | Nearest landmark of one number, benchmarks 5 apart, 1-40 | "8 is nearest to 5 / 10 / 15" | 8 sits on a small line, nearer 10 | 5-6 |
| 2 | Nearest ten of one number, 1-99 | "47 is nearest to 30 / 40 / 50" | a 0-100 line with the number marked | 6-7 |
| 3 | Sum or difference, result to 40, benchmarks 5 apart | "9 + 7 is about 10 / 15 / 20" | "9 is about 10, 7 is about 5, so about 15" | 6-7 |
| 4 | Sum or difference within 100, benchmarks 10 apart | "38 + 21" | "40 + 20, so about 60" | 7-8 |
| 5 | Doubles and halves of two-digit numbers | "double 48" | "48 is about 50, double 50 is 100" | 7-8 |
| 6 | Two-digit number x 5 or x 10 | "38 x 5" | "38 is about 40, 40 x 10 = 400, half of that is 200" | 8 |
| 7 | Nearest hundred of one number, 1-999 | "468 is nearest to 400 / 500 / 600" | a 0-1000 line | 8 |
| 8 | Two-digit x one-digit, **two steps** | "96 x 5": step A: tap the friendly number (90 / 100 / 110), step B: tap the product (400 / 500 / 600) | "96 is about 100, 100 x 5 = 500" | 8-9 |
| 9 | Three-digit x one-digit, two steps | "396 x 5" | "396 is about 400, 400 x 5 = 2000" | 9 |
| 10 | Three-digit sums and differences | "412 + 289" | "about 400 + 300" | 9 |

Notes
- Rungs 3-6 and 8-10 follow the **strategy rule**: rounding each operand (to the rung's step) and calculating gives the same option as the nearest benchmark to the exact answer; questions where it does not (e.g. 8 + 8 at step 5) are excluded. Doubles are allowed where the rule holds.
- Rungs 5-6 are the bridge from sums to products ("x5 is half of x10"); rung 7 is the place-value step before rung 8. The teacher persona said none of these existed in v2; they are the main change.
- The age column is a guess. A child moves when the rule in 4.7 says so, not when the age says so.
- The full question pool per rung is enumerated by a script before any generator is built (plan, "pool audit"); a rung with fewer than 60 distinct questions (rungs 1-2) or 150 (the rest) is reworked with Rob.

### 4.3 How many? (flashed quantities)
A picture is flashed, then the child taps the number (4 choices; neighbours +-1, +-2).

| Rung | Content |
|---|---|
| 1 | 2-6, structured (ten-frame, dice) |
| 2 | 2-10, structured (ten-frame, bar, dice) |
| 3 | 5-15, structured plus grouped scatter |
| 4 | to 20, two ten-frames and scatter |
| 5 | scatter to 20, distractors +-1 |
| 6 | arrays (3 rows of 4) to 30, counted by groups |
| 7 | arrays to 60 in widely spaced buckets ("about 40") |
| 8 | arrays as multiplication: flashed rows x columns, three widely spaced choices |

Rungs 6-8 are the area-model link to multiplication and to About how much? rung 8.

### 4.4 Where does it go?
A numeral (or later an expression) and a marked line; the child taps a spot. Right if within 8% of the line's length; a miss shows the true spot. Rungs: 1: 0-10; 2: 0-20; 3: 0-50; 4: 0-100 marked at 0, 50, 100; 5: 0-100 ends only; 6: "where does 5 x 20 go?" on 0-100 (the bridge from line to product); 7: 0-1000. Scoring also records percent absolute error for the trial log (4.9).

### 4.5 Parked
**Which has more?** (dot clouds), fractions on a line. The persona review judged dot comparison the weakest-evidenced piece; it comes back only if the other three feel thin.

### 4.6 Flash, Look, and the "gut" mode
- Flash activities (How many?): the question waits on a big **Look** button; 300 ms after the tap the picture shows for the flash time; it hides; a blank holds ~150 ms; then the choices appear. Choices never show before the flash ends.
- **Look again:** one free replay per question (a button that appears with the choices). It is not a wrong answer, does not change the timing, and is logged (so we can see if it is overused). Reason: a child who was distracted should not be punished (both child personas).
- Timing families: *structured* start 1500 ms, floor 600, ceiling 3000; *scatter* start 1000, floor 500, ceiling 1500; shrink 15% after 3 right in a row, grow 20% after a wrong. Guesses to tune.
- **Gut mode experiment (About how much?, rungs 3+):** the sum is shown for a few seconds (start 4000 ms, floor 1500) then hides before the choices appear, so exact working is not possible. Behind a `?hide=1` switch only until Rob has tried it with the children; the sceptic review notes untimed choice makes "calculate, then pick" possible, and this restores the original "gut beats working it out" idea without a countdown.
- No countdown while answering, ever.

### 4.7 Growing with the child
- **Rungs per activity**, stored per child (4.2 to 4.4). Flash time is fine tuning within a rung; **content moves the child between rungs**. Activities progress independently (a child can be at rung 6 on How many? and rung 2 on About how much?; shown on results).
- **Start:** by age (<=6 rung 1; 7-8 rung 3; 9+ rung 5), clamped to the rungs built.
- **Promote** when the child has answered **at least 85% of the last 20 questions at this rung and has played at least two rounds there**. (Eight out of ten once is reachable by luck; two rounds on a rolling window is not.)
- **Demote** after two rounds in a row of 5/10 or worse.
- **Interleaving:** each round is 7 questions from the current rung and 3 from the one or two rungs below (same generators). Promotion counts the current-rung questions only. At rung 1 all 10 are rung 1.
- **After a long break:** if the last play was 21+ days ago, start one rung lower (never below 1). A rust-removal, not a penalty.
- **Easier / Harder** buttons move the rung by 1 any time.
- On promotion the flash relaxes half the way back to the family's start; a quiet "Next time: a little harder" line, no fanfare.
- At about one round a week, a promotion takes 2-4 weeks (two rounds minimum), so a ten-rung ladder is a year or more, which matches the horizon. **Rule of thumb for building:** keep three rungs ahead of the strongest child; draft further rungs with Rob before building.

### 4.8 Feedback
- Right: tick, soft tone. Wrong: the right choice marked (tick plus dashed keyline) and the **strategy** line from the table (4.2), a line with the number marked (rungs 1, 2, 7), or the regrouped counters ("7 = 5 + 2") for How many?. Where does it go? shows the true spot.
- Voice short and warm, never a verdict on the child. Right/wrong never by colour alone.

### 4.9 Measurement (so we can tell if it works)
- **Trial log** per child: last 200 trials `{ t, activity, rung, ok, ms, dist, exact, replay }` where `dist` is the distance of the chosen option from the correct one in steps (or percent error on the line), `exact` marks that the child picked the exact result when it was also an option (spotting calculators), `ms` is response time from when the choices appeared. Capped, local only, shown nowhere to the child.
- **Probe** (PR 6): a fixed 10-question set drawn from rungs *above* the child's level, no feedback, offered about every six weeks, results kept as a series. This is the only thing that can show transfer. Ladder promotion measures practice on one format, not improvement.
- Results show a grown-up line: rung per activity and the flash time.

### 4.10 Fairness rules (20,000-question seeded audits)
- Answer position balanced (3-choice: low/middle/high each 33% +-3%; 4-choice: 25% +-3%); the same question never twice in a round.
- **How many?**: no repeated count; layouts not predictable from count; structured and scatter interleaved at rungs 3+.
- **Where does it go?**: targets exclude landmarks; "always tap the middle" scores <= 15%.
- **About how much?**: correct = nearest benchmark to the exact result; exact result within 0.3 x step of a benchmark; exact result is itself a benchmark in <= 20% of questions; strategy rule (4.2); operands non-zero; for steps of 10 operands do not end in 5; pool-size gates as in 4.2.

### 4.11 Saved data
`kidsgames_estimation_<name>` = `{ v:1, rung: { aboutmuch, howmany, line }, recent: { <activity>: [last 20 booleans at the current rung] }, rounds: { "<activity>_<rung>": n }, run: { <activity>: { bad: n } }, flash: { structured, scatter, hide }, best: { "<activity>_<rung>": n }, last: <ISO date>, log: [ ...<=200 trials ] }`. `normaliseSave` never throws, clamps rungs to 1..ladder length, drops unknown keys, caps `log` and `recent`. Saves spread the existing data.

### 4.12 Hub, paint, art, accessibility
- **No free paint:** tokens.css has seven, six games use six, yellow is also the system's press/current colour. An eighth paint is chosen by Rob from swatches (Day and Dusk contrast). **The hub may not fit seven tiles at 360x640**; plan Task 0 checks first.
- Counters, ten-frames, dice, lines and the hub mark are drawn in code; no illustration batches.
- The flash is visual by nature; the picture container says a picture was shown, not what is in it. Choices are real buttons with numeric labels; the question and reveal are announced after the answer only. The ceiling and Look again are the accommodation for slow processing.

## 5. Approaches considered

| Approach | Verdict |
|---|---|
| **A. One game, three activities, estimation as the spine, built in small PRs** | Chosen by Rob. Estimation lives here; Maths stays exact. |
| B. Estimation as a Maths style | Rejected by Rob ("not really a maths skill; limited use without doing the sums"). Personas split on this; his call. |
| C. Dot flash first, estimation later | Rejected: the persona review (and Rob's own persona) said estimation would arrive last and feel bolted on. |
| D. A separate Estimate game | Rejected for now: no free paint, hub may be full. |

## 6. Phases (each a PR; STOP gates marked)
0. Spike: hub fit, paint, name. **STOP.**
1. Wire the game; the shared engine (ladder, promotion, saves, trial log); **About how much? rungs 1-3**; results; play-test. **STOP: the children play it.**
2. How many? rungs 1-3 (Look, mask, adaptive flash, Look again).
3. About how much? rungs 4-7 (bridges), with pool audits.
4. Where does it go? rungs 1-5.
5. About how much? rungs 8-10 (two-step "build the estimate"), strategy reveals polished, the `?hide=1` gut-mode experiment.
6. Probe; How many? rungs 4-8; Where does it go? 6-7; parked items.

## 7. Risks
- The ladder, thresholds (85% of 20, two rounds, 5/10) and timings are untested guesses.
- Strategy teaching in a solo app is unevidenced; the reveals may teach "round the exact answer". The `exact` flag in the log will show calculators.
- Age bands are guesses and from memory.
- The hub may not fit; there is no free paint.
- Children may calculate, then pick. The gut-mode experiment and the log are how we find out.

## 8. Decisions (all made 2026-12-06)
- Name: Estimation. Paint: teal. Hub: seven tiles fit (smallest tile 328x58 at 360x640, 93 px wide in phone landscape).
- Look again: on.
- Gut-mode experiment: waits for PR 5 (default; Rob did not ask for it earlier).
