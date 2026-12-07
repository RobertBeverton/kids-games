// Estimation: screens and timers
import { ROUND_LENGTH, TOP_RUNG, STEPS, LOOK_DELAY_MS, MASK_MS, normaliseSave, applyGap, trackOf, putTrack, planRound, buildRound, buildHowRound, afterRound, setRung, pushTrial, revealText, regroupText, familyOf, nextFlash, afterPromotion, seededRng } from './engine.js';
import { dotsSvg } from './pictures.js';

const GAME_ID = 'estimation';
const RIGHT_PAUSE_MS = 900;
const ACTIVITY_INTRO = { about: 'Pick the one that is about right.', how: 'Look quickly. How many did you see?' };
const $ = (id) => document.getElementById(id);
const sfx = (n) => { if (window.KidsGames) window.KidsGames.sfx(n); };
const say = (t) => { if (window.KidsGames) window.KidsGames.say(t); };
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };   // local date
const params = new URLSearchParams(location.search);
const random = params.get('seed') === null ? Math.random : seededRng(Number(params.get('seed')));   // ?seed= and ?flash= are for the browser test
const fixedFlash = Number(params.get('flash')) || 0;

let save = normaliseSave(null, null);
let round = null;   // { activity, questions, i, results, trials, flash, streak, timers, shownAt, answered, replayed }

function loadSaved() {
  const KG = window.KidsGames;
  let raw = null;
  try { raw = KG ? KG.loadGameData(GAME_ID) : null; } catch (e) { raw = null; }   // corrupt storage: start from the defaults
  save = applyGap(normaliseSave(raw, KG ? KG.player : null), today());
  showActivity();
}
function persist() { try { if (window.KidsGames) window.KidsGames.saveGameData(GAME_ID, save); } catch (e) { /* storage full or blocked: play on */ } }
function showScreen(id) { for (const s of ['es-settings', 'es-game', 'es-results']) $(s).hidden = s !== id; }
function squares(on) { return Array.from({ length: ROUND_LENGTH }, (_, i) => (i < on ? '<i class="on"></i>' : '<i></i>')).join(''); }

// ---- start screen ----

function showActivity() {
  for (const b of $('es-acts').children) b.setAttribute('aria-pressed', String(b.dataset.activity === save.activity));
  $('es-intro').textContent = ACTIVITY_INTRO[save.activity];
  $('es-example-about').hidden = save.activity !== 'about';
  $('es-example-how').hidden = save.activity !== 'how';
}

// ---- a round ----

function later(fn, ms) { round.timers.push(setTimeout(fn, ms)); }
function clearTimers() { if (round) round.timers.splice(0).forEach(clearTimeout); }

function startRound() {
  const activity = save.activity;
  const plan = planRound(trackOf(save, activity).rung, random);
  round = { activity, questions: activity === 'how' ? buildHowRound(plan, random) : buildRound(plan, random), i: 0, results: [], trials: [], flash: { ...save.flash }, streak: { structured: 0, scatter: 0 }, timers: [] };
  $('es-play-area').classList.toggle('es-play--how', activity === 'how');
  $('es-tiles').style.setProperty('--cols', activity === 'how' ? 4 : 3);
  showScreen('es-game');
  showQuestion();
}

function showQuestion() {
  const q = round.questions[round.i], how = round.activity === 'how';
  const prompt = how ? 'How many?' : q.rung === 3 ? 'About how much?' : 'Which is nearest?';
  $('es-figure').hidden = how;
  $('es-figure').textContent = how ? '' : q.text.replace('-', '−');
  $('es-stage').hidden = !how;
  $('es-flash').innerHTML = '';
  $('es-look').hidden = !how;
  $('es-again-look').hidden = true;
  $('es-prompt').textContent = prompt;
  $('es-progress').innerHTML = squares(round.i);
  $('es-progress').setAttribute('aria-label', 'Question ' + (round.i + 1) + ' of ' + ROUND_LENGTH);
  $('es-tiles').innerHTML = '';
  $('es-tiles').style.visibility = '';
  $('es-reveal').hidden = true;
  $('es-why').textContent = '';
  $('es-line').innerHTML = '';
  $('es-next').hidden = true;
  round.answered = false;
  round.replayed = false;
  if (how) {
    $('es-look').focus({ preventScroll: true });
    say(prompt + ' Tap Look.');
    return;
  }
  showChoices();
  $('es-prompt').focus({ preventScroll: true });
  say($('es-figure').textContent + '. ' + prompt);
}

function showChoices() {
  const q = round.questions[round.i];
  $('es-tiles').innerHTML = q.options.map((n, i) => '<button type="button" class="kg-tile" data-i="' + i + '">' + n + '</button>').join('');
  round.shownAt = performance.now();
}

// Tap, short wait, the picture, a short blank, then the choices. A second look replays it with the choices put away.
function flash() {
  const q = round.questions[round.i], began = performance.now();
  $('es-look').hidden = true;
  $('es-again-look').hidden = true;
  $('es-tiles').style.visibility = 'hidden';
  $('es-prompt').focus({ preventScroll: true });
  later(() => {
    $('es-flash').innerHTML = dotsSvg(q);
    later(() => {
      $('es-flash').innerHTML = '';
      later(() => {
        if (!$('es-tiles').children.length) showChoices();
        else round.shownAt += performance.now() - began;   // a second look is not thinking time
        $('es-tiles').style.visibility = '';
        $('es-again-look').hidden = round.replayed;
        say('Pick how many.');
      }, MASK_MS);
    }, fixedFlash || round.flash[familyOf(q)]);
  }, LOOK_DELAY_MS);
}

// For one-number questions: a close-up of the two benchmarks either side, with the jump to each.
function drawLine(el, a, step) {
  const low = a - (a % step), high = low + step;
  const at = (n) => (100 * (n - low)) / step + '%';
  let html = '';
  for (let n = low; n <= high; n++) html += '<span style="left:' + at(n) + '">' + (n === low || n === high ? '<b>' + n + '</b>' : '') + '</span>';
  for (const [from, to] of [[low, a], [a, high]]) {
    html += '<em class="' + (to - from < step / 2 ? 'es-near' : '') + '" style="left:' + at(from) + ';width:' + (100 * (to - from)) / step + '%"><b>' + (to - from) + '</b></em>';
  }
  el.innerHTML = html + '<i style="left:' + at(a) + '"><b>' + a + '</b></i>';
}

function answer(tile) {
  if (!round || round.answered) return;
  round.answered = true;
  const q = round.questions[round.i], how = round.activity === 'how';
  const chosen = Number(tile.dataset.i), ok = chosen === q.answerIndex;
  round.results.push({ rung: q.rung, ok });
  const trial = { t: Date.now(), activity: round.activity, rung: q.rung, q: q.text, ok, ms: Math.round(performance.now() - round.shownAt), dist: chosen - q.answerIndex };
  if (how) {
    const family = familyOf(q);
    Object.assign(trial, { replay: round.replayed, flash: round.flash[family] });
    if (!(ok && round.replayed)) {   // right after a second look says nothing about whether the flash can be shorter
      round.streak[family] = ok ? round.streak[family] + 1 : 0;
      round.flash[family] = nextFlash(round.flash[family], family, ok, round.streak[family]);
      round.streak[family] %= 3;
    }
  }
  round.trials.push(trial);
  const tiles = [...$('es-tiles').children];
  tiles.forEach((t) => { t.disabled = true; });
  tiles[q.answerIndex].classList.add('is-right');
  $('es-again-look').hidden = true;
  $('es-progress').innerHTML = squares(round.i + 1);
  if (ok) {
    sfx('right');
    say('Yes!');
    later(next, RIGHT_PAUSE_MS);
    return;
  }
  tile.classList.add('is-wrong');
  sfx('wrong');
  const why = how ? regroupText(q) : revealText(q);
  $('es-why').textContent = why;
  if (how) $('es-flash').innerHTML = dotsSvg(q);
  else if (q.rung !== 3) drawLine($('es-line'), q.a, STEPS[q.rung]);
  $('es-reveal').hidden = false;
  $('es-next').hidden = false;
  $('es-next').focus({ preventScroll: true });
  say('Not quite! ' + why);
}

function next() {
  if (!round) return;
  clearTimers();
  round.i += 1;
  if (round.i < ROUND_LENGTH) showQuestion();
  else finishRound();
}

function finishRound() {
  const { activity } = round;
  const score = round.results.filter((r) => r.ok).length;
  const { save: track, moved: step } = afterRound(trackOf(save, activity), round.results, today());
  save = round.trials.reduce(pushTrial, putTrack(save, activity, track));
  if (activity === 'how') {
    const ease = step === 1 ? afterPromotion : (ms) => ms;
    save.flash = { structured: ease(round.flash.structured, 'structured'), scatter: ease(round.flash.scatter, 'scatter') };
  }
  const rungPlayed = trackOf(save, activity).rung - step;
  persist();
  try { if (window.KidsGames) window.KidsGames.recordSession(GAME_ID); } catch (e) { /* no hub square, but play goes on */ }
  clearTimers();
  round = null;
  $('es-done-squares').innerHTML = squares(ROUND_LENGTH);
  $('es-score').textContent = score + ' right. Your best: ' + trackOf(save, activity).best[rungPlayed] + '.';
  $('es-harder').hidden = step !== 1;
  showRung();
  showScreen('es-results');
  sfx('win');
  $('es-again').focus({ preventScroll: true });
}

function showRung() {
  const { rung } = trackOf(save, save.activity);
  const looked = save.activity === 'how' ? ' · Looked for ' + (save.flash.structured / 1000).toFixed(1) + ' s' : '';
  $('es-rung').textContent = 'Level ' + rung + ' of ' + TOP_RUNG + looked;
  $('es-easier').disabled = rung <= 1;
  $('es-tougher').disabled = rung >= TOP_RUNG;
}
function changeRung(delta) {
  const track = setRung(trackOf(save, save.activity), delta);
  save = { ...putTrack(save, save.activity, track), last: today() };
  persist();
  $('es-harder').hidden = true;
  showRung();
  sfx('tap');
  say($('es-rung').textContent);
}

// Leaving mid-round saves nothing: no square, no best, no ladder move, no change to the flash time.
function leaveRound() {
  clearTimers();
  round = null;
  showScreen('es-settings');
  showActivity();
}

$('es-acts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-activity]');
  if (!b) return;
  save = { ...save, activity: b.dataset.activity };
  showActivity();
  sfx('tap');
});
$('es-play').addEventListener('click', () => { sfx('start'); startRound(); });
$('es-again').addEventListener('click', () => { sfx('start'); startRound(); });
$('es-done').addEventListener('click', () => { sfx('tap'); leaveRound(); });
$('es-stop').addEventListener('click', () => { sfx('tap'); leaveRound(); });
$('es-next').addEventListener('click', () => { sfx('tap'); next(); });
$('es-look').addEventListener('click', () => { if (round) { sfx('tap'); flash(); } });
$('es-again-look').addEventListener('click', () => { if (round && !round.answered) { round.replayed = true; sfx('tap'); flash(); } });
$('es-tiles').addEventListener('click', (e) => { const t = e.target.closest('.kg-tile'); if (t) answer(t); });
$('es-easier').addEventListener('click', () => changeRung(-1));
$('es-tougher').addEventListener('click', () => changeRung(1));

drawLine($('es-example'), 12, 5);
$('es-example-dots').innerHTML = dotsSvg({ n: 7, layout: 'frame' });
loadSaved();
if (window.KidsGames) {
  // A round belongs to the player who started it: drop it so nothing is saved under the new name.
  window.KidsGames.onPlayerChange(() => { leaveRound(); loadSaved(); });
}
