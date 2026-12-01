// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Tools for the app's language catalogs (src/renderer/i18n).
//
//   node scripts/i18n.mjs check <tag>   what is wrong with one language's file (placeholders, plural forms, markup,
//                                       missing or unknown keys); exits 1 when something is. `check all` does each.
//   node scripts/i18n.mjs stubs         writes <tag>.json as a copy of the English for every language of the app that
//                                       has no file yet, so the app builds while a translation is still to come.
//   node scripts/i18n.mjs english       prints the English catalog as JSON.
//
// The English lives in en.ts; this bundles it with esbuild into a temp file to read it.
import { build } from 'esbuild';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'src/renderer/i18n');
const [command, arg] = process.argv.slice(2);

const tmp = mkdtempSync(join(os.tmpdir(), 'idea-designer-i18n-'));
let code = 0;
try {
  const outfile = join(tmp, 'catalog.mjs');
  await build({
    stdin: {
      contents: "export { en } from './en'; export { checkCatalog } from './check'; export { UI_LANGUAGES } from '../../main/types';",
      resolveDir: dir,
      loader: 'ts',
    },
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    logLevel: 'warning',
  });
  const { en, checkCatalog, UI_LANGUAGES } = await import(pathToFileURL(outfile).href);
  const others = UI_LANGUAGES.filter((t) => t !== 'en');
  const file = (tag) => join(dir, `${tag}.json`);

  if (command === 'english') {
    console.log(JSON.stringify(en, null, 2));
  } else if (command === 'stubs') {
    for (const tag of others) {
      if (existsSync(file(tag))) continue;
      writeFileSync(file(tag), `${JSON.stringify(en, null, 2)}\n`);
      console.log(`wrote ${tag}.json as a copy of the English`);
    }
  } else if (command === 'check' && arg) {
    for (const tag of arg === 'all' ? others : [arg]) {
      if (!others.includes(tag)) {
        console.error(`${tag} is not a language of the app (${others.join(', ')})`);
        code = 1;
        continue;
      }
      let cat;
      try {
        cat = JSON.parse(readFileSync(file(tag), 'utf8'));
      } catch (err) {
        console.error(`${tag}.json could not be read as JSON: ${err.message}`);
        code = 1;
        continue;
      }
      const problems = checkCatalog(tag, en, cat);
      const same = Object.keys(en).filter((k) => cat[k] === en[k]).length;
      if (problems.length) {
        code = 1;
        console.error(`${tag}: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
        for (const p of problems) console.error(`  ${p}`);
      } else {
        console.log(`${tag}: sound, ${Object.keys(en).length} messages, ${same} the same as the English`);
      }
    }
  } else {
    console.error('usage: node scripts/i18n.mjs check <tag>|all | stubs | english');
    code = 1;
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
