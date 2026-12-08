# Estimation build log

## 2026-12-06: Task 0 (hub spike)

- Worktree `../kids-games-quicklook`, branch `feature/estimation` from `origin/master` at `1bb9949` (Merge PR #27, Money).
- Baseline: `node --test games/*/tests/*.test.js` = **269 tests, 269 pass, 0 fail**, about 13 s.
- Hub with a seventh tile (a Money clone, `--others: 6`), measured with Money's own hub checks (no scrolling, every tile on screen, tile >= 44 px, name not cut off) at 360x640, 390x844, 768x1024, 1280x720, 844x390, ages 5 and 9: **all pass.** Smallest tile at 360x640 is 328x58 (it is 328x67 with six tiles); at 844x390 the smallest is 93 wide (111 with six).
- Paint: no free hue among the seven (yellow is the system's). Candidates measured (Day / Dusk): teal #00758A / #35D0DC; sky #0B7DB0 / #5CC8F2; brown #8A5A2B / #E0A872; lime #5F7A00 / #B5D83A. Text on paint: white on Day teal 5.37, ink on Dusk teal 9.85. Brown and lime fall to dE 6-8 from red/orange under colour-blindness simulation (existing worst pairs are 17-20), so they are out. Teal and sky pass.
- Decisions by Rob (same day): name **Estimation** (hub names are plain and descriptive; "Quick Look" was not); paint **teal** (Day #00758A / white text 5.37:1, Dusk #35D0DC / ink text 9.85:1); hub with seven tiles is fine; design v3 approved; Look again **on**. "Estimation" (one 10-letter word) re-measured in the narrowest tile (844x390, 93 px): name fits.
- Names from here: game id and folder `estimation`, page `docs/estimation.html`, app root `es-app`, build prefix `ES_`, saves `kidsgames_estimation_<name>`, branch `feature/estimation`.
- Task 0 done. Next: Task 1 (wire the empty game into the build).

## 2026-12-07: Task 1 (empty game wired in)

- Skeleton `games/estimation/`, BUILD 7 in `build.sh`, CI game list, grown-ups guide line, README build line. Minimal play-test written first and seen to fail (no built page), then pass.
- Ruling: the `teal` token went into `shared/tokens.css` now, not in Task 8 — without it the page falls back to blue. `DESIGN.md` entry still belongs to Task 8.
- Ruling: PRODUCT.md and the README game description wait for Task 8 — the game does nothing yet, so listing it as live would be wrong.
- Money's task also fixed a stray `\n` in `_cleanup`; already fixed on master, nothing to do.
- Verified: `bash build.sh` (no warnings), Estimation play-test ok, Money play-test 5223 checks, 269 unit tests. Rebuilt `docs/` not committed.

## 2026-12-07: Tasks 2 to 4 (pools, engine, questions)

- Pool audit: rung 1 = 30, rung 2 = 80, rung 3 = 586. Rung 1 missed the plan's gate of 60. Put to four viewpoints (child, Year 1 teacher, parent, ponytail), all picked: keep 3-39 and accept it. Question wording: a big number and "Which is nearest?".
- Ruling: 227 of rung 3's 586 sums land exactly on a benchmark (39%, over the 20% rule), so the generator draws those 18% of the time. 359 others remain.
- Ruling: dropped the trial log's `exact` flag — the choices are benchmarks, so the exact result is only ever offered when it is also correct; the flag could not spot a child who calculates. Response time is the only signal left.
- Ruling: dropped "no more than two in a row in the same slot" — it would let a child rule out a slot.
- Ruling: the save holds only what About how much? uses (one rung, no activity maps, no flash times). Later activities add keys; `normaliseSave` makes that safe.
- Note: with 7 current-rung questions per round, the 20-answer window means promotion takes three rounds at rung 2 and up, two at rung 1.

## 2026-12-07: Tasks 5 to 7 (screens and the built-page test)

- Ruling: no `pictures.js`. The reveal's number line is a few lines of HTML and CSS, spanning one step either side of the three choices (not 0-100).
- Ruling: the start screen is title, one line and Play. There is only one activity, so no tiles.
- Ruling: a progress square is painted per question answered (DESIGN.md), not per right answer as the plan said.
- Ruling: the results screen says "Level 1 of 3", not "rung". Right answers move on after 0.9 s.
- Found by the browser test: phone landscape scrolled (fixed with a two-column grid). Found by eye in screenshots: an empty line under the sum reveal, awkward wrapping, "Play again" on two lines (all fixed).
- Verified: Estimation unit tests (30) and the built-page play-test (802 checks).

## 2026-12-07: Task 8 (hub, paint, docs)

- Hub tile and a code-drawn mark (two wavy lines in a circle). Maths, Money and Sentence Blocks play-tests now expect seven tiles.
- Verified: all six games with browser tests pass on the rebuilt pages (Type Trainer has none).

## 2026-12-07: final review and fix pass

- Fixed (important): about a third of questions had the number outside all three choices, so the end tile was a giveaway. The number now sits between the end choices.
- Fixed (small): sums with both numbers multiples of 5 removed (rung 3 is now 543 sums); a sum landing on a benchmark is shown as a sum, not an estimate; "nearest to"; shorter start line; digits clear of the tick; impossible saved dates ignored; local date built by hand; stray `\n` in `build.sh`; stale comment.
- Open, Rob's call: the promotion rule lets about 75% accuracy through, and an uneven child can bounce between rungs with the drop unannounced.
- Open, watch in play: in about half of the sums, a child who rounds to the nearest ten would pick a different choice (the game teaches rounding to five).
- Not checked: a real screen reader.
- Verified: 303 unit tests, Estimation play-test (805 checks), screenshots at 360x640 and 844x390.

## 2026-12-07: first feedback from Rob

- Rob tested the game and logic: working as expected.
- Start page looked empty: now centred, with the game mark and an example number line.
- A wrong answer on a number question now shows why: a close-up line between the two nearest choices with the jump to each ("2 from 25. 3 from 30."). Sums keep their rounding explanation.
- Sideways phone: Next moved to the top row. Verified with the play-test (820 checks).

## 2026-12-07: How many? levels 1 to 3

Rob merged PR 1 (#29) and asked for How many? next. Built to the plan's "PR 2" scope.

- Ruling: "never repeat a count in a round" cannot hold (level 1 has five counts, a round has ten questions): never the same count twice in a row instead. Cost if wrong: counts feel repetitive.
- Ruling: the four choices are neighbouring numbers, low to high, all inside the level's range, answer in each place equally often. Cost if wrong: too close for the youngest, and the smallest and biggest counts come up less often.
- Ruling: scattered dots are 2 to 4 groups of 2 to 5, each laid out like a die face in its own quarter; no free scatter until level 4+. Cost if wrong: groups too easy.
- Ruling: About how much? keeps its place at the top of the save, How many? sits under `how`, so existing progress carries over untouched.
- Ruling: the flash time adapts during a round and is saved when the round finishes. The results line shows the frames/dice time, not the scatter time.
- Review fixes: choices outside the level gave the answer away (level 1, "6 7 8 9" always meant 6); a right answer after Look again no longer shortens the flash; second looks no longer count in answer time; the group explanation reads in picture order; small groups no longer line up into one row.

## 2026-12-07: changes after first play

Design: `docs/superpowers/specs/2026-12-07-estimation-first-feedback-design.md`.

- Ruling: one flash time instead of two; an older save keeps its frames-and-dice time. Cost if wrong: three dice start too fast for a child tuned on one die (a wrong answer lengthens it).
- Ruling: the sentence under the activity buttons is gone, to make room for the level buttons; the worked example says the same. Cost if wrong: a grown-up has less to go on.
- Ruling: the first How many? round says "Your best", "New best!" only when an earlier best is beaten.
- Review fixes: picking a harder level now eases a short flash; a count may repeat (never twice running was a clue worth one choice in four); "New best!" and the move up are now tested. This replaces the earlier "never the same count twice in a row" ruling. Cost if wrong: level 1 sometimes shows the same picture twice running.
- Left as is: a tablet that sleeps with the choices up counts that time, so the next right answer scores 1.
