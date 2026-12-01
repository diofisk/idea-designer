// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// --release (npm run dist): no source maps (they carry the whole TypeScript source), and minified code.
const release = process.argv.includes('--release');
// metafile: which packages each bundle took code from, for the open-source notices (below).
const common = { bundle: true, sourcemap: !release, minify: release, legalComments: 'none', logLevel: 'warning', target: ['es2022'], metafile: true };

// The notice at the top of every file the app ships: minifying strips the comments of the source files.
const NOTICE =
  '/*! Idea Designer. (c) 2026 Dionis Kolaj. Free software under the GNU Affero General Public License, version 3 or ' +
  'later, with no warranty. Source: https://github.com/diofisk/idea-designer */';
// The Node bundles are ESM, where `require` does not exist; CommonJS dependencies (mammoth, for .docx notes) call it
// for Node built-ins, so give the bundle a real one.
const nodeEsmBanner = { js: `${NOTICE}\nimport { createRequire as __idCreateRequire } from 'node:module'; const require = __idCreateRequire(import.meta.url);` };
const banner = { js: NOTICE };

// The prompt files, put into main.js as they are (`__PROMPTS__`), so the installed app needs no prompts folder. Every
// file the app loads must be there.
const promptsDir = resolve(root, 'prompts');
const files = Object.fromEntries(
  readdirSync(promptsDir)
    .filter((n) => n.endsWith('.md'))
    .map((n) => [n, readFileSync(join(promptsDir, n), 'utf8')]),
);
const needed = [...readFileSync(resolve(root, 'src/main/prompts.ts'), 'utf8').matchAll(/'([a-z_]+\.md)'/g)].map((m) => m[1]);
const missing = needed.filter((n) => !(n in files));
if (missing.length) throw new Error(`prompts/ is missing ${missing.join(', ')}`);

// The licence, shipped beside the app so Settings can open it: the notice (who wrote it, which licence, the
// permission to combine it with Anthropic's SDK), then the text of the GNU AGPL.
const textOf = (name) => readFileSync(resolve(root, name), 'utf8').replace(/\r\n/g, '\n').trim();
const licenceText = `${textOf('NOTICE')}\n\n${'='.repeat(78)}\n\n${textOf('LICENSE')}\n`;

const bundles = await Promise.all([
  build({
    ...common,
    entryPoints: [resolve(root, 'src/main/main.ts')],
    outfile: resolve(dist, 'main/main.js'),
    platform: 'node',
    format: 'esm',
    banner: nodeEsmBanner,
    external: ['electron', '@anthropic-ai/claude-agent-sdk'],
    define: {
      __PROMPTS__: JSON.stringify(files),
    },
  }),
  // The headless runner: it reads prompts/ and is left out of the installed app (package.json).
  build({
    ...common,
    entryPoints: [resolve(root, 'src/cli/run.ts')],
    outfile: resolve(dist, 'cli/run.js'),
    platform: 'node',
    format: 'esm',
    banner: nodeEsmBanner,
    external: ['@anthropic-ai/claude-agent-sdk'],
  }),
  build({
    ...common,
    entryPoints: [resolve(root, 'src/preload/preload.ts')],
    outfile: resolve(dist, 'preload/preload.cjs'),
    platform: 'node',
    format: 'cjs',
    banner,
    external: ['electron'],
  }),
  build({
    ...common,
    entryPoints: [resolve(root, 'src/renderer/app.ts')],
    outfile: resolve(dist, 'renderer/app.js'),
    platform: 'browser',
    format: 'iife',
    banner,
  }),
]);

cpSync(resolve(root, 'src/renderer/index.html'), resolve(dist, 'renderer/index.html'));
writeFileSync(resolve(dist, 'LICENSE.txt'), licenceText);
writeFileSync(resolve(dist, 'THIRD-PARTY-NOTICES.txt'), thirdPartyNotices(bundles));

/**
 * The open-source notices (2026-11-19): the release bundles are minified with their legal comments stripped, so the
 * licenses of what they contain are gathered here instead, with the packages the installed app carries in its own
 * node_modules (the production dependencies, the Claude Agent SDK among them). Each package's name, version, license
 * and license file, as its authors ship them. Settings opens the file; NOTICE points to it.
 */
function thirdPartyNotices(results) {
  const dirs = new Map();
  const pkgDir = (file) => {
    const parts = file.split(/[\\/]/);
    const at = parts.lastIndexOf('node_modules');
    if (at < 0) return null;
    const take = parts[at + 1]?.startsWith('@') ? 3 : 2;
    return resolve(root, ...parts.slice(0, at + take));
  };
  for (const r of results) for (const input of Object.keys(r.metafile?.inputs ?? {})) {
    const dir = pkgDir(input);
    if (dir) dirs.set(dir, true);
  }
  // What electron-builder packs from node_modules: the production dependencies and theirs.
  const pending = Object.keys(JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).dependencies ?? {}).map((name) => [name, root]);
  while (pending.length) {
    const [name, from] = pending.pop();
    let dir = null;
    for (let d = from; ; d = dirname(d)) {
      const candidate = join(d, 'node_modules', name);
      if (existsSync(join(candidate, 'package.json'))) {
        dir = candidate;
        break;
      }
      if (dirname(d) === d || !d.startsWith(root)) break;
    }
    if (!dir || dirs.has(dir)) continue;
    dirs.set(dir, true);
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    for (const dep of Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.optionalDependencies ?? {}) })) pending.push([dep, dir]);
  }
  const entries = [];
  for (const dir of dirs.keys()) {
    let pkg;
    try {
      pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    } catch {
      continue;
    }
    const files = readdirSync(dir).filter((f) => /^(licen[cs]e|copying|notice)([.-].*)?$/i.test(f));
    const texts = files.map((f) => readFileSync(join(dir, f), 'utf8').trim());
    // Some packages carry the licenses of what they bundle in a folder of their own (unpdf: PDF.js, Apache 2.0).
    for (const sub of ['licenses', join('dist', 'licenses')]) {
      const d = join(dir, sub);
      if (!existsSync(d)) continue;
      for (const f of readdirSync(d)) texts.push(`${f}:

${readFileSync(join(d, f), 'utf8').trim()}`);
    }
    const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type ?? 'see the package';
    entries.push({ key: `${pkg.name}@${pkg.version}`, text: `${pkg.name} ${pkg.version}\nLicense: ${license}${pkg.homepage ? `\nHomepage: ${pkg.homepage}` : ''}\n\n${texts.join('\n\n') || '(No license file in the package; its license is named above.)'}` });
  }
  entries.sort((a, b) => a.key.localeCompare(b.key));
  const unique = entries.filter((e, i) => i === 0 || entries[i - 1].key !== e.key);
  const rule = '\n\n' + '='.repeat(78) + '\n\n';
  return [
    'IDEA DESIGNER: OPEN-SOURCE NOTICES',
    '',
    'Idea Designer includes the open-source components below, each under its own license, reproduced here as its authors ship it.',
    'Electron and Chromium, on which the app runs, come with their own notices in the installation folder: LICENSE.electron.txt and LICENSES.chromium.html.',
    rule.trim(),
    unique.map((e) => e.text).join(rule),
    '',
  ].join('\n');
}
cpSync(resolve(root, 'src/renderer/styles.css'), resolve(dist, 'renderer/styles.css'));
console.log(release ? `build ok (release: minified, no source maps, ${Object.keys(files).length} prompts)` : `build ok (${Object.keys(files).length} prompts)`);
