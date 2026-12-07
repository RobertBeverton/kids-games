// How often does a localStorage write fail to survive a reload? file:// against http://, under parallel load.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE);
const DOCS = path.resolve('docs');
const server = http.createServer((req, res) => {
  res.setHeader('content-type', 'text/html; charset=utf-8');
  fs.createReadStream(path.join(DOCS, new URL(req.url, 'http://x').pathname)).on('error', () => res.end()).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const N = Number(process.env.N || 150), WORKERS = Number(process.env.WORKERS || 6);

async function run(label, url, next) {
  let lost = 0, done = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    while (done < N) {
      done += 1;
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(url);
      await page.evaluate(() => localStorage.setItem('probe', 'x'));
      if (next) await page.goto(next); else await page.reload();
      if ((await page.evaluate(() => localStorage.getItem('probe'))) !== 'x') lost += 1;
      await ctx.close();
    }
  }));
  console.log(label, 'lost', lost, 'of', done);
}
const bases = { file: pathToFileURL(DOCS).href + '/', http: 'http://127.0.0.1:' + server.address().port + '/' };
for (const [label, base] of Object.entries(bases)) {
  await run(label + ' reload', base + 'index.html');
  await run(label + ' navigate', base + 'estimation.html', base + 'index.html');
}
await browser.close();
server.close();
