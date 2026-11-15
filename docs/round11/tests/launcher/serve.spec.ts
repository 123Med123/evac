import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { request } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

const release = resolve(process.env.EVAC_RELEASE_DIR ?? '.');
const engine = process.env.EVAC_LAUNCHER === 'pwsh' ? 'pwsh' : 'node';
const script = resolve(release, 'launcher', engine === 'pwsh' ? 'serve.ps1' : 'serve.mjs');

function get(port: number, path: string, method = 'GET', headers = {}) {
  return new Promise<{ status: number; headers: import('node:http').IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method, headers, timeout: 4000 }, res => {
      const chunks: Buffer[] = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('Local HTTP timed out')));
    req.on('error', reject);
    req.end();
  });
}

async function reservePort() {
  const socket = createServer(connection => connection.destroy());
  await new Promise<void>((resolve, reject) => {
    socket.once('error', reject);
    socket.listen(0, '127.0.0.1', resolve);
  });
  return { socket, port: (socket.address() as AddressInfo).port };
}

async function stop(process: ChildProcess) {
  if (!process.pid || process.exitCode !== null || process.signalCode !== null) return;
  const exited = new Promise<void>(resolve => process.once('exit', () => resolve()));
  process.kill();
  await Promise.race([exited, delay(2500, null, { ref: false })]);
  if (process.exitCode === null && process.signalCode === null) process.kill('SIGKILL');
}

async function start(port: number) {
  const args = engine === 'pwsh' ? ['-NoProfile', '-File', script] : [script];
  const child = spawn(engine === 'node' ? process.execPath : engine, args, {
    cwd: release,
    env: { ...process.env, PORT: String(port), EVAC_PORT: String(port), EVAC_NOOPEN: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let failure: Error | undefined;
  child.on('error', error => { failure = error; });
  for (const stream of [child.stdout, child.stderr]) stream?.on('data', chunk => { output += chunk; });
  try {
    for (let n = 0; n < 100; n++) {
      const advertised = [...output.matchAll(/https?:\/\/(?:localhost|127\.0\.0\.1):(\d+)/g)];
      if (advertised.length) {
        const actual = Number(advertised.at(-1)?.[1]);
        if ((await get(actual, '/').catch(() => null))?.status === 200) {
          return { child, actual, output: () => output };
        }
      }
      if (failure || child.exitCode !== null) break;
      await delay(100);
    }
    throw new Error(failure?.message ?? 'No serving loopback URL was announced. Output:\n' + output);
  } catch (error) {
    await stop(child);
    throw error;
  }
}

test('Loopback launcher serves assets, HEAD, byte ranges, and concurrent reads', async () => {
  await access(script);
  await access(resolve(release, 'dist/index.html'));
  const { socket, port } = await reservePort();
  await new Promise<void>(resolve => socket.close(() => resolve()));
  const server = await start(port);
  try {
    assert.equal(server.actual, port, 'Launcher should honour the requested free port');
    const home = await get(port, '/');
    assert.equal(home.status, 200);
    assert.match(String(home.headers['content-type']), /text\/html/i);
    const asset = home.body.toString().match(/<script\b[^>]+src=["']([^"']+\.js)["']/i)?.[1];
    assert.ok(asset, 'Expected a JavaScript asset in index.html');
    const assetPath = new URL(asset, 'http://localhost/').pathname;
    const js = await get(port, assetPath);
    assert.equal(js.status, 200);
    assert.match(String(js.headers['content-type']), /javascript/i);
    assert.equal((await get(port, '/evac-qa-missing.json')).status, 404);
    const range = await get(port, assetPath, 'GET', { Range: 'bytes=0-15' });
    assert.equal(range.status, 206);
    assert.equal(range.headers['content-range'], 'bytes 0-15/' + js.body.length);
    assert.deepEqual(range.body, js.body.subarray(0, 16));
    const head = await get(port, assetPath, 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.body.length, 0);
    const replies = await Promise.all(Array.from({ length: 50 }, () => get(port, '/')));
    assert.ok(replies.every(reply => reply.status === 200));
  } finally {
    await stop(server.child);
  }
});

test('A busy requested port advances to the next port and prints only the serving URL', async () => {
  await access(script);
  const { socket, port } = await reservePort();
  try {
    const server = await start(port);
    try {
      assert.equal(server.actual, port + 1);
      const urls = [...server.output().matchAll(/https?:\/\/(?:localhost|127\.0\.0\.1):(\d+)/g)];
      assert.ok(urls.length > 0 && urls.every(match => Number(match[1]) === server.actual));
    } finally {
      await stop(server.child);
    }
  } finally {
    await new Promise<void>(resolve => socket.close(() => resolve()));
  }
});
