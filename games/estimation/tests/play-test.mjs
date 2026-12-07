// Built-page proof for Estimation: opens the BUILT page (docs/estimation.html) in a real browser.
//
//   bash build.sh
//   PLAYWRIGHT_CORE=<path or URL of playwright-core's index.mjs> node games/estimation/tests/play-test.mjs
//   (drives Microsoft Edge; PAGE=<url> to test another build, BROWSER_CHANNEL=chrome for Chrome, SHOTS=<folder> for screenshots)
//
//  1. Start screen: title, shell bar, teal paint.
//  2. A whole round, right and wrong taps, expected answers worked out from the SOURCE engine with the same seed: three ascending tiles,
//     nothing marked before the tap, the reveal after a wrong tap, Next, results, the saved data and one hub square.
//  3. The level buttons, Stop saves nothing, a long break drops a rung, junk in storage still plays.
//  4. No scrolling at 360x640 and 844x390, Day and Dusk, a five- and a nine-year-old (start, question, reveal, results).
//  5. The hub tile links to the game and shows the painted square.
//  6. A clean console.
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { serveDocs } = await import(pathToFileURL(path.join(ROOT, 'tools', 'serve-docs.mjs')).href);
const SITE = await serveDocs(path.join(ROOT, 'docs'));
const PAGE = process.env.PAGE || SITE + 'estimation.html';
const { STEPS, seededRng, planRound, buildRound, buildHowRound, revealText, regroupText } = await import(pathToFileURL(path.join(ROOT, 'games', 'estimation', 'js', 'engine.js')).href);
const failures = [], errors = [];
let checks = 0;
const check = (cond, m) => { checks++; if (!cond) failures.push(m); };
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });

async function open({ age = 5, size = [360, 640], theme = 'colourful-light', save, seed = 7 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] } });
  await ctx.addInitScript(([age, theme, save]) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('kidsgames_players', JSON.stringify({ Kit: { name: 'Kit', manualAge: age, theme, avatar: 0, createdAt: '2026-01-01' } }));
    localStorage.setItem('kidsgames_activePlayer', JSON.stringify('Kit'));
    if (save !== undefined) localStorage.setItem('kidsgames_estimation_Kit', save);
  }, [age, theme, save]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  // the shell reports the junk we plant on purpose
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('KidsGames: corrupt data')) errors.push(m.text()); });
  page.setDefaultTimeout(4000);
  await page.goto(PAGE + '?seed=' + seed);
  await page.waitForSelector('#es-app');
  return { ctx, page };
}
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('kidsgames_estimation_Kit') || 'null'));
const expected = (rung, seed = 7) => { const r = seededRng(seed); return buildRound(planRound(rung, r), r); };
const levelPressed = (page) => page.locator('#es-levels [aria-pressed="true"]').getAttribute('data-level');
const fits = async (page, tag) => {
  const m = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, vh: innerHeight, sw: document.documentElement.scrollWidth, vw: innerWidth }));
  check(m.sh <= m.vh + 1 && m.sw <= m.vw + 1, `${tag}: scrolls (${m.sw}x${m.sh} in ${m.vw}x${m.vh})`);
};
const shot = async (page, name) => { if (!process.env.SHOTS) return; mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); };

// Plays one round; wrongAt = question numbers to get wrong.
async function play(page, questions, { wrongAt = [], tag = '' } = {}) {
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    await page.waitForFunction((n) => document.querySelector('#es-progress').getAttribute('aria-label') === 'Question ' + n + ' of 10', i + 1);
    const seen = await page.evaluate(() => ({
      figure: document.querySelector('#es-figure').textContent,
      tiles: [...document.querySelectorAll('#es-tiles .kg-tile')].map((t) => ({ n: Number(t.textContent), attrs: t.getAttributeNames().join(), cls: t.className, h: t.getBoundingClientRect().height })),
      why: document.querySelector('#es-why').textContent,
      line: document.querySelector('#es-line').children.length,
    }));
    check(seen.figure === q.text.replace('-', '−'), `${tag} Q${i + 1}: shows "${seen.figure}", expected ${q.text}`);
    check(JSON.stringify(seen.tiles.map((t) => t.n)) === JSON.stringify(q.options), `${tag} Q${i + 1}: tiles ${seen.tiles.map((t) => t.n)} expected ${q.options}`);
    check(seen.tiles.every((t) => t.attrs === 'type,class,data-i' && t.cls === 'kg-tile'), `${tag} Q${i + 1}: something marks a tile before the tap`);
    check(seen.why === '' && seen.line === 0, `${tag} Q${i + 1}: the reveal is filled before the tap`);
    check(seen.tiles.every((t) => t.h >= 64), `${tag} Q${i + 1}: tiles too small`);
    const wrong = wrongAt.includes(i);
    await page.locator('#es-tiles .kg-tile').nth(wrong ? (q.answerIndex + 1) % 3 : q.answerIndex).click();
    check((await page.locator('#es-tiles .kg-tile.is-right').getAttribute('data-i')) === String(q.answerIndex), `${tag} Q${i + 1}: the right tile is not marked`);
    if (wrong) {
      check((await page.locator('#es-why').innerText()) === revealText(q), `${tag} Q${i + 1}: reveal text is wrong`);
      check((await page.locator('#es-line i').count()) === (q.rung === 3 ? 0 : 1), `${tag} Q${i + 1}: line marker`);
      const jumps = await page.locator('#es-line em').allInnerTexts();
      const gap = q.a % STEPS[q.rung];
      check(jumps.join() === (q.rung === 3 ? '' : [gap, STEPS[q.rung] - gap].join()), `${tag} Q${i + 1}: jumps on the line are ${jumps}`);
      await fits(page, `${tag} reveal rung ${q.rung}`);
      await shot(page, `${tag}-reveal-rung${q.rung}`);
      await page.locator('#es-next').click();
    }
  }
  await page.waitForSelector('#es-results:not([hidden])');
}

// ---- 1 and 2: start screen, a whole round ----
{
  const { ctx, page } = await open();
  check((await page.title()) === 'Estimation', 'title: ' + (await page.title()));
  check((await page.locator('#kg-shell').count()) === 1, 'shell bar missing');
  check((await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--paint').trim().toUpperCase())) === '#00758A', 'paint is not teal');
  await fits(page, 'start');
  check((await page.locator('#es-example em').allInnerTexts()).join() === '2,3', 'the start screen should show an example line');
  await page.locator('#es-play').click();
  await play(page, expected(1), { wrongAt: [1, 4], tag: 'age5' });
  check((await page.locator('#es-score').innerText()) === '8 right. Your best: 8.', 'score line: ' + (await page.locator('#es-score').innerText()));
  const s = await stored(page);
  check(s.rung === 1 && s.best['1'] === 8 && s.rounds['1'] === 1 && s.log.length === 10 && s.recent.length === 10, 'saved data after a round: ' + JSON.stringify(s));
  check(s.log.every((t) => Number.isFinite(t.ms) && Number.isInteger(t.dist)), 'trial log entries');
  check((await page.evaluate(() => window.KidsGames.progress.estimation)) === 1, 'one finished round should be one hub square');

  // ---- 3: the level buttons and Stop ----
  const tops = await page.evaluate(() => [...document.querySelectorAll('#es-levels button')].map((b) => b.offsetTop));
  check(new Set(tops).size === 1, 'the three level buttons should sit in one row: ' + tops);
  await page.locator('#es-done').click();
  check((await levelPressed(page)) === '1', 'the level the game is on should be pressed');
  await page.locator('[data-level="3"]').click();
  check((await stored(page)).rung === 3 && (await levelPressed(page)) === '3', 'picking level 3 did not stick');
  await page.locator('[data-activity="how"]').click();
  check((await levelPressed(page)) === '1', 'each activity should keep its own level');
  await page.locator('[data-activity="about"]').click();
  await page.locator('[data-level="2"]').click();
  await page.reload();
  await page.waitForSelector('#es-app');
  check((await levelPressed(page)) === '2', 'the picked level should survive a reload');
  await page.locator('#es-play').click();
  check((await page.locator('#es-figure').textContent()) === expected(2)[0].text, 'Play should start at the picked level');
  await page.locator('#es-tiles .kg-tile').first().click();
  const before = JSON.stringify(await stored(page));
  await page.locator('#es-stop').click();
  await page.waitForTimeout(1200);
  check(await page.locator('#es-settings').isVisible(), 'Stop did not go back to the start');
  check(JSON.stringify(await stored(page)) === before, 'Stop changed the save');
  await ctx.close();
}
// a long break starts one rung lower; junk in storage still plays
for (const [name, save, rung] of [
  ['long break', JSON.stringify({ rung: 3, last: '2020-01-01' }), 2],
  ['junk', '{not json', 1],
  ['wrong shapes', JSON.stringify({ rung: 'x', recent: 5, log: 'y' }), 1],
]) {
  const { ctx, page } = await open({ save });
  await page.locator('#es-play').click();
  await play(page, expected(rung), { tag: name });
  check((await stored(page)).rung === rung, name + ': rung after the round');
  await ctx.close();
}

// ---- 4: every size, both themes, a nine-year-old (starts at the top rung) ----
for (const size of [[360, 640], [844, 390]]) {
  for (const theme of ['colourful-light', 'colourful-dark']) {
    for (const [age, rung] of [[5, 1], [9, 3]]) {
      const tag = `${size[0]}x${size[1]}-${theme === 'colourful-dark' ? 'dusk' : 'day'}-age${age}`;
      const { ctx, page } = await open({ age, size, theme });
      await fits(page, tag + ' start');
      await shot(page, tag + '-start');
      await page.locator('#es-play').click();
      await fits(page, tag + ' question');
      await shot(page, tag + '-question');
      const qs = expected(rung);
      await play(page, qs, { wrongAt: [0, qs.findIndex((q, i) => i > 0 && q.rung !== qs[0].rung)].filter((i) => i >= 0), tag });
      await fits(page, tag + ' results');
      await shot(page, tag + '-results');
      await ctx.close();
    }
  }
}

// ---- How many? ----
const expectedHow = (rung, seed = 7, nth = 1) => { const r = seededRng(seed); let out; for (let i = 0; i < nth; i++) out = buildHowRound(planRound(rung, r), r); return out; };
const dots = (page) => page.locator('#es-flash .es-dots circle').count();
const FLASH = 700;
async function openHow(opts = {}) {
  const o = await open(opts);
  await o.page.goto(PAGE + '?seed=7&flash=' + FLASH);
  await o.page.locator('[data-activity="how"]').click();
  return o;
}
async function playHow(page, questions, { wrongAt = [], againAt = [0], slowAt = -1, tag }) {
  const waited = [];   // per question: how long the choices had been up when we answered, second look included
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i], at = `${tag} how Q${i + 1}`;
    await page.waitForFunction((n) => document.querySelector('#es-progress').getAttribute('aria-label') === 'Question ' + n + ' of 10', i + 1);
    await page.waitForTimeout(200);
    check((await dots(page)) === 0 && (await page.locator('#es-tiles .kg-tile').count()) === 0, at + ': dots or choices before Look was tapped');
    await fits(page, tag + ' how look');
    if (i === 0) await shot(page, tag + '-how-look');
    await page.locator('#es-look').click();
    await page.waitForSelector('#es-flash .es-dots', { state: 'attached' });
    check((await dots(page)) === q.n, `${at}: ${await dots(page)} dots, expected ${q.n}`);
    check((await page.locator('#es-tiles .kg-tile').count()) === 0, at + ': choices show while the picture does');
    if (i === 0) await shot(page, tag + '-how-flash');
    await page.waitForSelector('#es-flash .es-mask', { state: 'attached' });
    check((await dots(page)) === 0 && (await page.locator('#es-tiles .kg-tile').count()) === 0, at + ': the jumble should replace the picture, before the choices');
    if (i === 0) await shot(page, tag + '-how-mask');
    await page.locator('#es-tiles .kg-tile').first().waitFor();
    const choicesAt = Date.now();
    check((await dots(page)) === 0, at + ': the dots are still there with the choices');
    const tiles = (await page.locator('#es-tiles .kg-tile').allInnerTexts()).map(Number);
    check(JSON.stringify(tiles) === JSON.stringify(q.options), `${at}: choices ${tiles}, expected ${q.options}`);
    if (againAt.includes(i)) {
      await page.locator('#es-again-look').click();
      await page.waitForSelector('#es-flash .es-dots', { state: 'attached' });
      check(!(await page.locator('#es-tiles .kg-tile').first().isVisible()), at + ': choices should be put away during a second look');
      await page.locator('#es-tiles .kg-tile').first().waitFor();
      check(!(await page.locator('#es-again-look').isVisible()), at + ': only one second look per question');
    }
    const wrong = wrongAt.includes(i);
    if (i === slowAt) await page.waitForTimeout(3300);
    waited.push(Date.now() - choicesAt);
    await page.locator('#es-tiles .kg-tile').nth(wrong ? (q.answerIndex + 1) % 4 : q.answerIndex).click();
    if (wrong) {
      check((await page.locator('#es-why').innerText()) === regroupText(q), at + ': reveal text is wrong');
      check((await dots(page)) === q.n, at + ': the reveal should show the picture again');
      await fits(page, tag + ' how reveal');
      await shot(page, `${tag}-how-reveal-${q.layout}-${q.rung}`);
      await page.locator('#es-next').click();
    }
  }
  await page.waitForSelector('#es-results:not([hidden])');
  return waited;
}
{
  const { ctx, page } = await openHow();
  await fits(page, 'how start');
  check(await page.locator('#es-example-how').isVisible() && !(await page.locator('#es-example-about').isVisible()), 'the example should follow the activity');
  await page.locator('#es-play').click();
  const waited = await playHow(page, expectedHow(1), { wrongAt: [4, 6], againAt: [0, 1, 2], slowAt: 3, tag: 'age5' });
  const s = await stored(page);
  check(s.activity === 'how' && s.how.best['1'] === 8 && s.how.rounds['1'] === 1 && Object.keys(s.rounds).length === 0, 'How many? saves its own ladder: ' + JSON.stringify(s.how));
  check(s.log.length === 10 && s.log.every((t) => t.activity === 'how' && Number.isInteger(t.flash)) && s.log[0].replay === true && s.log[3].replay === false, 'How many? trial log');
  check(s.log[3].flash === 1500, 'right answers after a second look should not shorten the flash: ' + s.log[3].flash);
  check(s.log[0].ms < waited[0], `the second look should not count in the answer time: logged ${s.log[0].ms} of ${waited[0]}`);
  check(s.flash !== 1500, 'the flash time should have adapted');
  // three right after a second look = 1 each, one slow = 2, two wrong = 0, four quick = 3 each
  check(s.log.map((t) => t.points).join() === '1,1,1,2,0,3,0,3,3,3', 'points: ' + s.log.map((t) => t.points));
  check(s.how.points['1'] === 17, 'best points: ' + JSON.stringify(s.how.points));
  check((await page.locator('#es-score').innerText()) === '17 points. Your best: 17.', 'results line: ' + (await page.locator('#es-score').innerText()));
  await page.locator('#es-again').click();
  await playHow(page, expectedHow(1, 7, 2), { againAt: [], tag: 'age5-second' });
  check((await page.locator('#es-score').innerText()) === '30 points. New best!', 'better round: ' + (await page.locator('#es-score').innerText()));
  check(await page.locator('#es-harder').isVisible() && (await stored(page)).how.rung === 2, 'two good rounds should move up and say so');
  await page.locator('#es-done').click();
  check((await levelPressed(page)) === '2', 'the start page should show the new level');
  await page.locator('#es-play').click();
  await page.locator('#es-stop').click();
  // Stop in the middle of a flash: nothing more appears and nothing is saved
  await page.locator('#es-play').click();
  const before = JSON.stringify(await stored(page));
  await page.locator('#es-look').click();
  await page.locator('#es-stop').click();
  await page.waitForTimeout(FLASH + 800);
  check((await dots(page)) === 0 && (await page.locator('#es-settings').isVisible()), 'Stop during a flash should end it');
  check(JSON.stringify(await stored(page)) === before, 'Stop during a flash changed the save');
  await ctx.close();
}
for (const size of [[360, 640], [844, 390]]) {
  for (const theme of ['colourful-light', 'colourful-dark']) {
    const tag = `${size[0]}x${size[1]}-${theme === 'colourful-dark' ? 'dusk' : 'day'}-age9`;
    const { ctx, page } = await openHow({ age: 9, size, theme });
    await fits(page, tag + ' how start');
    await shot(page, tag + '-how-start');
    await page.locator('#es-play').click();
    const qs = expectedHow(3);
    const first = (layout, rung) => qs.findIndex((q) => q.layout === layout && q.rung === rung);
    await playHow(page, qs, { wrongAt: [first('frame', 3), first('dice', 3), first('dice', 2), first('dice', 1), first('frame', 2)].filter((i) => i >= 0), tag });
    await fits(page, tag + ' how results');
    await ctx.close();
  }
}

// ---- 5: the hub ----
{
  const { ctx, page } = await open();
  await page.goto(process.env.HUB || SITE + 'index.html');
  await page.evaluate(() => window.KidsGames.recordSession('estimation'));
  await page.reload();
  const tile = page.locator('.mark[data-game="estimation"]');
  check((await tile.getAttribute('href')) === 'estimation.html', 'hub: no Estimation tile linking to the game');
  check((await tile.locator('.kg-squares i.on').count()) === 1, 'hub: the finished round is not painted');
  await fits(page, 'hub');
  await page.waitForTimeout(900);   // let the mark finish painting on before any screenshot
  await shot(page, 'hub');
  await ctx.close();
}

await browser.close();
check(errors.length === 0, 'console errors: ' + errors.join(' | '));
if (failures.length) { console.error(`Estimation play-test FAILED (${failures.length} of ${checks}):\n  ` + failures.slice(0, 25).join('\n  ')); process.exit(1); }
console.log(`Estimation play-test passed (${checks} checks).`);
