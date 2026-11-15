// Evac offline launcher: a tiny web server with no dependencies and no internet access needed.
// It serves the built game (the "app" folder next to this file, or "dist" when run from the source folder)
// on http://localhost:5180 and opens it in the default browser. Needs only Node.js 18 or newer.
import { createServer } from 'node:http';
import { existsSync, createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = [join(here, 'app'), join(here, '..', 'dist')].find((p) => existsSync(join(p, 'index.html')));
if (!root) {
  console.error('Could not find the game files (an "app" folder with index.html next to this file). Run "npm run build" first.');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.gz': 'application/gzip',
};

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = resolve(root, '.' + normalize('/' + rel));
    // Never serve anything outside the game folder.
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    let target = file;
    if (!existsSync(target) || statSync(target).isDirectory()) {
      // A missing file with an extension is a real 404 (so the game falls back cleanly); only page-like paths get the home page.
      if (extname(target)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
        return;
      }
      target = join(root, 'index.html');
    }
    const type = TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    createReadStream(target).pipe(res);
  } catch {
    res.writeHead(400).end('Bad request');
  }
});

function openBrowser(url) {
  if (process.argv.includes('--no-open')) return;
  const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try {
    spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {
    /* the address is printed below anyway */
  }
}

// One 'listening' handler only: a busy port moves on to the next one and only the port that really opened is announced.
function listen(port, tries = 0) {
  const onError = (e) => {
    server.off('listening', onListening);
    if (e.code === 'EADDRINUSE' && tries < 15) listen(port + 1, tries + 1);
    else {
      console.error('Could not start the server:', e.message);
      process.exit(1);
    }
  };
  const onListening = () => {
    server.off('error', onError);
    const url = `http://localhost:${port}/`;
    console.log('\n  Evac is running (no internet needed).');
    console.log(`  Open ${url} in Chrome, Edge or Firefox.`);
    console.log('  Keep this window open while you play. Press Ctrl+C to stop.\n');
    openBrowser(url);
  };
  server.once('error', onError);
  server.once('listening', onListening);
  server.listen(port, '127.0.0.1');
}

listen(Number(process.env.PORT) || 5180);
