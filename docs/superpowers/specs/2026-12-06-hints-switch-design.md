# Hints on/off switch (design)

**Why:** some kids wait for the dashed hint on the right answer instead of working it out. A grown-up should be able to turn hints off for that child.

**Goals:** one "Hints: On / Off" switch per player, read by the games that give a timed or streak hint: Maths (15s Easy / 25s Medium) and Memory Match (hint after 3 misses). Money has no such hint (its dashed highlight only follows a wrong tap, which is the reveal we keep), so it is unchanged.
**Non-goals:** no choice of seconds; the reveal after a wrong tap is unchanged (the child must see and tap the right answer); no per-game setting.
**Anti-goal:** hints off must never leave a child stuck. Wrong-tap reveal and its tap-to-continue stay.

**Approaches considered:** (A) per-player, shared — chosen, matches how theme is stored and suits siblings on one device; (B) per game — repeats the control and can disagree between games; (C) one global switch — wrong for several kids on one device.

**Design**
- Player record gets `hints` (default on; a missing value counts as on, so existing players are unchanged). Saved with `savePlayer`.
- `KidsGames.player` exposes `hints` (boolean).
- Grown-ups overlay in `shared/shell.html` gets a "Hints" On/Off segmented control (same pattern as the theme control), wired in `shared/shell.js`, applying to the active player.
- Maths: `main.js` passes no `onHint` when hints are off, so no timer starts (`GameSession` already skips a null `onHint`). Memory Match: `offerHint` returns early. Both read the switch when the game starts / the hint would fire.
- Tests: Maths unit test (no hint timer when off, timer when on); shell/play-test check that the switch persists per player. Rebuild `docs/` with `bash build.sh`.

**Left to the builder:** exact label wording, how Money/Memory Match read the flag (follow what each already does for `KidsGames.player`).
