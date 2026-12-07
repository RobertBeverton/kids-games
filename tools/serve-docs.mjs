// Serves the built pages to the browser tests. Not file://, because Chrome on the CI runner now and then loses
// a localStorage write across a page load there, which failed good builds.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/** Serves the files in `dir` (flat) on a free local port, and returns the base URL, ending in "/". */
export async function serveDocs(dir) {
  const server = http.createServer(async (req, res) => {
    const name = path.basename(new URL(req.url, 'http://localhost').pathname);
    if (name === 'favicon.ico') return res.writeHead(204).end();   // the browser asks unprompted; a 404 would log a console error
    try {
      const body = await readFile(path.join(dir, name));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(body);
    } catch (e) {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  server.unref();   // never keeps a finished test running
  return 'http://127.0.0.1:' + server.address().port + '/';
}
