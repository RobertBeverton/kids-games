// Built-page proof for Estimation (minimal for now; grows with the screens): opens the BUILT page (docs/estimation.html) in a real browser.
//
//   bash build.sh
//   PLAYWRIGHT_CORE=<path or URL of playwright-core's index.mjs> node games/estimation/tests/play-test.mjs
//   (drives Microsoft Edge; PAGE=<url> to test another build, BROWSER_CHANNEL=chrome to use Chrome)
//
//  1. The page title is "Estimation", the shell bar and heading are there, the page is painted teal.
//  2. A clean console.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const URL = process.env.PAGE || pathToFileURL(path.join(ROOT, 'docs', 'estimation.html')).href;
const failures = [];
const check = (cond, m) => { if (!cond) failures.push(m); };
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const errors = [];
const page = await (await browser.newContext({ viewport: { width: 360, height: 640 } })).newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.setDefaultTimeout(4000);
try {
  await page.goto(URL);
  await page.waitForSelector('#es-app');
  check((await page.title()) === 'Estimation', 'page title is not "Estimation": ' + (await page.title()));
  check((await page.locator('#kg-shell').count()) === 1, 'shell bar missing');
  check((await page.locator('h1').first().innerText()).trim() === 'Estimation', 'heading is not "Estimation"');
  const paint = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--paint').trim().toUpperCase());
  check(paint === '#00758A', 'Day paint is not teal: ' + paint);
} catch (e) {
  failures.push(String(e.message || e));
}
await browser.close();
check(errors.length === 0, 'console errors: ' + errors.join(' | '));
if (failures.length) { console.error('FAIL\n  ' + failures.join('\n  ')); process.exit(1); }
console.log('Estimation play-test: ok');
