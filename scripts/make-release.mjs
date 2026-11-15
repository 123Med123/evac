// Builds the game and assembles release/evac-offline/ (the folder to zip and hand over).
// Run:  npm run release
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const out = join(root, 'release', 'evac-offline');
execSync('npm run build', { cwd: root, stdio: 'inherit' });
if (existsSync(out)) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'dist'), join(out, 'app'), { recursive: true });
for (const f of ['serve.ps1', 'serve-lite.ps1', 'serve.mjs', 'start.bat', 'start.command', 'README-OFFLINE.txt']) cpSync(join(root, 'launcher', f), join(out, f));
console.log(`\nDone: ${out}\nZip that folder. On Windows, double-click start.bat: nothing to install (it uses the PowerShell/.NET that ships with Windows).`);
