// Estimation: screens
import { ROUND_LENGTH, TOP_RUNG, STEPS, normaliseSave, applyGap, planRound, buildRound, afterRound, setRung, pushTrial, revealText, seededRng } from './engine.js';

const GAME_ID = 'estimation';
const RIGHT_PAUSE_MS = 900;
const $ = (id) => document.getElementById(id);
const sfx = (n) => { if (window.KidsGames) window.KidsGames.sfx(n); };
const say = (t) => { if (window.KidsGames) window.KidsGames.say(t); };
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };   // local date
const seed = new URLSearchParams(location.search).get('seed');
const random = seed === null ? Math.random : seededRng(Number(seed));   // ?seed= is for the browser test

let save = normaliseSave(null, null);
let round = null;   // { questions, i, results, trials, shownAt, answered, timer }

function loadSaved() {
  const KG = window.KidsGames;
  let raw = null;
  try { raw = KG ? KG.loadGameData(GAME_ID) : null; } catch (e) { raw = null; }   // corrupt storage: start from the defaults
  save = applyGap(normaliseSave(raw, KG ? KG.player : null), today());
}
function persist() { try { if (window.KidsGames) window.KidsGames.saveGameData(GAME_ID, save); } catch (e) { /* storage full or blocked: play on */ } }
function showScreen(id) { for (const s of ['es-settings', 'es-game', 'es-results']) $(s).hidden = s !== id; }
function squares(on) { return Array.from({ length: ROUND_LENGTH }, (_, i) => (i < on ? '<i class="on"></i>' : '<i></i>')).join(''); }

function startRound() {
  round = { questions: buildRound(planRound(save.rung, random), random), i: 0, results: [], trials: [] };
  showScreen('es-game');
  showQuestion();
}

function showQuestion() {
  const q = round.questions[round.i];
  const prompt = q.rung === 3 ? 'About how much?' : 'Which is nearest?';
  $('es-figure').textContent = q.text.replace('-', '−');
  $('es-prompt').textContent = prompt;
  $('es-progress').innerHTML = squares(round.i);
  $('es-progress').setAttribute('aria-label', 'Question ' + (round.i + 1) + ' of ' + ROUND_LENGTH);
  $('es-tiles').innerHTML = q.options.map((n, i) => '<button type="button" class="kg-tile" data-i="' + i + '">' + n + '</button>').join('');
  $('es-reveal').hidden = true;
  $('es-why').textContent = '';
  $('es-line').innerHTML = '';
  $('es-next').hidden = true;
  round.answered = false;
  round.shownAt = performance.now();
  $('es-prompt').focus({ preventScroll: true });
  say($('es-figure').textContent + '. ' + prompt);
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
  const q = round.questions[round.i];
  const chosen = Number(tile.dataset.i), ok = chosen === q.answerIndex;
  round.results.push({ rung: q.rung, ok });
  round.trials.push({ t: Date.now(), rung: q.rung, q: q.text, ok, ms: Math.round(performance.now() - round.shownAt), dist: chosen - q.answerIndex });
  const tiles = [...$('es-tiles').children];
  tiles.forEach((t) => { t.disabled = true; });
  tiles[q.answerIndex].classList.add('is-right');
  $('es-progress').innerHTML = squares(round.i + 1);
  if (ok) {
    sfx('right');
    say('Yes!');
    round.timer = setTimeout(next, RIGHT_PAUSE_MS);
    return;
  }
  tile.classList.add('is-wrong');
  sfx('wrong');
  $('es-why').textContent = revealText(q);
  if (q.rung !== 3) drawLine($('es-line'), q.a, STEPS[q.rung]);
  $('es-reveal').hidden = false;
  $('es-next').hidden = false;
  $('es-next').focus({ preventScroll: true });
  say('Not quite! ' + revealText(q));
}

function next() {
  if (!round) return;
  round.i += 1;
  if (round.i < ROUND_LENGTH) showQuestion();
  else finishRound();
}

function finishRound() {
  const score = round.results.filter((r) => r.ok).length;
  const { save: moved, moved: step } = afterRound(save, round.results, today());
  save = round.trials.reduce(pushTrial, moved);
  const rungPlayed = step ? save.rung - step : save.rung;
  persist();
  try { if (window.KidsGames) window.KidsGames.recordSession(GAME_ID); } catch (e) { /* no hub square, but play goes on */ }
  round = null;
  $('es-done-squares').innerHTML = squares(ROUND_LENGTH);
  $('es-score').textContent = score + ' right. Your best: ' + save.best[rungPlayed] + '.';
  $('es-harder').hidden = step !== 1;
  showRung();
  showScreen('es-results');
  sfx('win');
  $('es-again').focus({ preventScroll: true });
}

function showRung() {
  $('es-rung').textContent = 'Level ' + save.rung + ' of ' + TOP_RUNG;
  $('es-easier').disabled = save.rung <= 1;
  $('es-tougher').disabled = save.rung >= TOP_RUNG;
}
function changeRung(delta) {
  save = { ...setRung(save, delta), last: today() };
  persist();
  $('es-harder').hidden = true;
  showRung();
  sfx('tap');
  say($('es-rung').textContent);
}

// Leaving mid-round saves nothing: no square, no best, no ladder move.
function leaveRound() {
  if (round) clearTimeout(round.timer);
  round = null;
  showScreen('es-settings');
}

$('es-play').addEventListener('click', () => { sfx('start'); startRound(); });
$('es-again').addEventListener('click', () => { sfx('start'); startRound(); });
$('es-done').addEventListener('click', () => { sfx('tap'); leaveRound(); });
$('es-stop').addEventListener('click', () => { sfx('tap'); leaveRound(); });
$('es-next').addEventListener('click', () => { sfx('tap'); next(); });
$('es-tiles').addEventListener('click', (e) => { const t = e.target.closest('.kg-tile'); if (t) answer(t); });
$('es-easier').addEventListener('click', () => changeRung(-1));
$('es-tougher').addEventListener('click', () => changeRung(1));

drawLine($('es-example'), 12, 5);
loadSaved();
if (window.KidsGames) {
  // A round belongs to the player who started it: drop it so nothing is saved under the new name.
  window.KidsGames.onPlayerChange(() => { leaveRound(); loadSaved(); });
}
