import { createServer } from 'node:http';
import { access, readFile } from 'node:fs/promises';
import { keithCatalog } from './public/catalog.js';
import { makeDemo } from './scripts/demo-audio.mjs';

const host = process.env.HOST || '127.0.0.1';
const privateDemo = new URL('./public/get-lifted-demo.m4a', import.meta.url);
const hasPrivateDemo = ['127.0.0.1', '::1', 'localhost'].includes(host) &&
  await access(privateDemo).then(() => true, () => false);
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/catalog.js', ['catalog.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/turntable.jpg', ['turntable.jpg', 'image/jpeg']],
  ['/keith-murray-live.jpg', ['keith-murray-live.jpg', 'image/jpeg']],
  ['/keith-murray-crates.jpg', ['keith-murray-crates.jpg', 'image/jpeg']],
  ['/keith-murray-features.jpg', ['keith-murray-features.jpg', 'image/jpeg']],
  ['/keith-murray-1994.jpeg', ['keith-murray-1994.jpeg', 'image/jpeg']],
  ...(hasPrivateDemo ? [['/get-lifted-demo.m4a', ['get-lifted-demo.m4a', 'audio/mp4']]] : []),
  ...keithCatalog.map(({ id }) => {
    const file = 'album-backdrops/' + id + '.jpg';
    return ['/' + file, [file, 'image/jpeg']];
  }),
]);

const demos = [0, 1, 2].map(makeDemo);
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const match = /^\/demo-([0-2])\.wav$/.exec(path);
  const file = files.get(path);
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  if (!match && !file) return res.writeHead(404).end('Page missing');
  try {
    let data = match ? demos[Number(match[1])] : await readFile(new URL('./public/' + file[0], import.meta.url));
    if (path === '/' && !hasPrivateDemo) {
      data = Buffer.from(data.toString('utf8').replace('<html lang="en">', '<html lang="en" data-private-demo="unavailable">'));
    }
    const headers = { 'Content-Type': match ? 'audio/wav' : file[1], 'X-Content-Type-Options': 'nosniff' };
    let start = 0;
    let end = data.length - 1;
    let status = 200;
    if (headers['Content-Type'].startsWith('audio/')) {
      headers['Accept-Ranges'] = 'bytes';
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (range && (range[1] || range[2])) {
        start = range[1] ? Number(range[1]) : Math.max(0, data.length - Number(range[2]));
        if (range[1] && range[2]) end = Math.min(end, Number(range[2]));
        if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + data.length }).end();
        headers['Content-Range'] = `bytes ${start}-${end}/${data.length}`;
        status = 206;
      }
    }
    res.writeHead(status, { ...headers, 'Content-Length': end - start + 1 });
    res.end(req.method === 'HEAD' ? undefined : data.subarray(start, end + 1));
  } catch {
    res.writeHead(500).end('Preview asset missing');
  }
}).listen(Number(process.env.PORT || 4173), host, function () {
  console.log(`Record store preview http://${host === '::1' ? '[::1]' : host}:${this.address().port}`);
});
