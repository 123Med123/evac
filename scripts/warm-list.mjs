// After the build: write dist/warm.json, the list of files the game uses while playing (towns, models, audio,
// art, languages). The page downloads them quietly in the background after the first visit so the hosted site
// also plays offline. Run automatically by `npm run build`.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const FOLDERS = ['demo', 'data', 'models', 'textures', 'audio', 'thumbs', 'art', 'icons', 'locales', 'ui'];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = [];
for (const f of FOLDERS) {
  try {
    for (const p of walk(join(dist, f))) files.push(relative(dist, p).split(sep).join('/'));
  } catch {
    /* a folder that is not there is fine */
  }
}
// Lazy-loaded scripts and fonts (the export tool, accounts, extra scripts) so they also work offline.
try {
  for (const p of walk(join(dist, 'assets'))) files.push(relative(dist, p).split(sep).join('/'));
} catch {
  /* none */
}
files.sort();
const bytes = files.reduce((s, f) => s + statSync(join(dist, f)).size, 0);
writeFileSync(join(dist, 'warm.json'), JSON.stringify({ bytes, files }));
console.log(`warm.json: ${files.length} files, ${(bytes / 1048576).toFixed(1)} MB`);
