// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Runs after `npm run dist` (npm's postdist hook): copies the fresh portable exe from release/ to the project root,
// where the author launches it from, so the copy in use is never older than the last build.
import { copyFileSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, 'release', 'Idea Designer.exe');
const dst = resolve(root, 'Idea Designer.exe');

if (!existsSync(src)) {
  console.error('copy-portable: release/Idea Designer.exe is missing; the build did not produce it.');
  process.exit(1);
}
try {
  copyFileSync(src, dst);
  console.log(`copy-portable: updated ${dst} (${statSync(dst).mtime.toLocaleString()})`);
} catch (err) {
  console.error(`copy-portable: could not replace ${dst}: ${err.message}. Close Idea Designer and run "npm run postdist".`);
  process.exit(1);
}
