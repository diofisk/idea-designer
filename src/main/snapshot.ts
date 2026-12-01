// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// A text snapshot of a repository for engines that cannot run commands or read files themselves:
// file tree, recent git history, instruction files, manifests, then the most relevant source files
// until a character budget is spent.
import { execFile, spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { withSafeGit } from './gitEnv';

export type Snapshot = { text: string; fileCount: number; shownCount: number; chars: number };

export const IGNORE_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'release', 'out', 'target', 'bin', 'obj', 'Library', 'Temp', 'Logs', 'UserSettings',
  '.idea', '.vs', '.vscode', '__pycache__', '.next', '.nuxt', '.cache', 'coverage', '.turbo', '.parcel-cache', '.gradle',
  '.mypy_cache', '.pytest_cache', 'venv', '.venv', 'Pods', 'DerivedData', 'vendor', 'third_party', 'ThirdParty',
]);
const SKIP_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.bmp', '.webp', '.svg', '.pdf', '.zip', '.gz', '.7z', '.rar', '.exe', '.dll', '.so',
  '.dylib', '.wasm', '.mp3', '.wav', '.ogg', '.mp4', '.mov', '.ttf', '.otf', '.woff', '.woff2', '.eot', '.psd', '.fbx', '.blend',
  '.unity', '.prefab', '.asset', '.mat', '.anim', '.controller', '.meta', '.unitypackage', '.jar', '.class', '.pyc', '.lock', '.map',
  '.db', '.sqlite', '.bin', '.dat', '.pak', '.log', '.snap',
]);
const EXT_PRIORITY: Record<string, number> = {
  '.ts': 5, '.tsx': 5, '.cs': 5, '.py': 5, '.rs': 5, '.go': 5, '.java': 5, '.kt': 5, '.swift': 5,
  '.js': 4, '.jsx': 4, '.mjs': 4, '.cjs': 4, '.rb': 4, '.php': 4, '.vue': 4, '.svelte': 4, '.dart': 4,
  '.md': 3, '.html': 3, '.toml': 3, '.sql': 3, '.graphql': 3, '.proto': 3,
  '.css': 2, '.scss': 2, '.json': 2, '.yaml': 2, '.yml': 2, '.sh': 2, '.ps1': 2, '.xml': 2,
  '.txt': 1, '.cfg': 1, '.ini': 1, '.env.example': 1,
};
const HOT_DIRS = /(^|[\\/])(src|source|app|apps|lib|ui|core|components|pages|routes|server|client|Assets[\\/]Scripts|scripts|cmd|internal|pkg)([\\/]|$)/i;
const INSTRUCTION_NAMES = /^(claude|agents|readme|contributing|design|architecture|changelog|todo|roadmap|notes)(\.|$)/i;
const MANIFEST_NAMES = new Set([
  'package.json', 'pyproject.toml', 'requirements.txt', 'cargo.toml', 'go.mod', 'pom.xml', 'build.gradle', 'build.gradle.kts',
  'gemfile', 'composer.json', 'tsconfig.json', 'manifest.json', 'opencode.json', 'pubspec.yaml', 'mix.exs',
]);
/**
 * Files that are never put into a prompt, whatever the project's .gitignore says: environment files, keys,
 * certificates, credential stores. The snapshot goes to the engine as plain text.
 */
const SECRET_NAME = /^(\.env(\..*)?|.*\.(pem|key|pfx|p12|keystore|jks|kdbx|ppk)|id_(rsa|dsa|ecdsa|ed25519)(\..*)?|\.npmrc|\.netrc|\.pypirc|\.htpasswd|credentials(\..*)?|secrets?(\..*)?)$/i;
const SECRET_OK = /^\.env\.(example|sample|template|dist)$/i;

/** True for a file the snapshot may show: not a dot-file, not a secret by its name, not a binary or lock file. */
function shownName(name: string): boolean {
  if (SECRET_OK.test(name)) return true;
  if (name.startsWith('.') || SECRET_NAME.test(name)) return false;
  if (SKIP_EXT.has(path.extname(name).toLowerCase())) return false;
  return !(/\.min\.(js|css)$/i.test(name) || /^package-lock\.json$|^yarn\.lock$|^pnpm-lock\.yaml$/i.test(name));
}
const shownDir = (name: string) => !(IGNORE_DIRS.has(name) || (name.startsWith('.') && name !== '.claude' && name !== '.github'));

/**
 * The project's files as git sees them: tracked files and untracked ones that .gitignore does not exclude, relative to
 * `root`. Null when the folder is not in a git checkout, git is missing, or the list is empty (a folder its own
 * repository ignores, such as one inside a home-directory dotfiles repo): the caller then walks the folder instead.
 */
function gitFiles(root: string): Promise<string[] | null> {
  return new Promise((resolve) => {
    execFile(
      'git',
      ['--no-optional-locks', '-C', root, '-c', 'core.quotePath=false', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
      { windowsHide: true, timeout: 10000, maxBuffer: 64 * 1024 * 1024, env: withSafeGit() },
      (err, stdout) => {
        const files = err ? [] : stdout.split('\0').filter(Boolean);
        resolve(files.length ? files : null);
      },
    );
  });
}

type Entry = { rel: string; abs: string; size: number; depth: number };

async function walk(root: string, maxFiles = 6000, maxDepth = 9): Promise<Entry[]> {
  const out: Entry[] = [];
  // In a git checkout, the list comes from git, so nothing .gitignore excludes (a local config, a key) is ever shown.
  const tracked = await gitFiles(root);
  if (tracked) {
    for (const rel of tracked.sort((a, b) => a.localeCompare(b))) {
      if (out.length >= maxFiles) break;
      const segments = rel.split('/');
      const name = segments.pop() ?? '';
      if (segments.length > maxDepth || !segments.every(shownDir) || !shownName(name)) continue;
      const abs = path.join(root, rel);
      const st = await fs.stat(abs).catch(() => null);
      if (st?.isFile()) out.push({ rel, abs, size: st.size, depth: segments.length });
    }
    return out;
  }
  const stack: Array<{ dir: string; depth: number }> = [{ dir: root, depth: 0 }];
  while (stack.length && out.length < maxFiles) {
    const { dir, depth } = stack.pop()!;
    let items: import('node:fs').Dirent[] = [];
    try {
      items = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const it of items) {
      const abs = path.join(dir, it.name);
      if (it.isDirectory()) {
        if (!shownDir(it.name)) continue;
        if (depth < maxDepth) stack.push({ dir: abs, depth: depth + 1 });
      } else if (it.isFile()) {
        if (!shownName(it.name)) continue;
        let size = 0;
        try {
          size = (await fs.stat(abs)).size;
        } catch {
          continue;
        }
        out.push({ rel: path.relative(root, abs).replace(/\\/g, '/'), abs, size, depth });
        if (out.length >= maxFiles) break;
      }
    }
  }
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

function score(e: Entry): number {
  const name = path.basename(e.rel);
  const ext = path.extname(name).toLowerCase();
  if (e.size === 0) return -100;
  if (MANIFEST_NAMES.has(name.toLowerCase()) && !/node_modules/.test(e.rel)) return 90 - e.depth * 2;
  if (INSTRUCTION_NAMES.test(name)) return 100 - e.depth * 3;
  if (/^docs?[\\/]/i.test(e.rel) && ext === '.md') return 60 - e.depth;
  let s = (EXT_PRIORITY[ext] ?? 0) * 10 - e.depth * 2;
  if (!(ext in EXT_PRIORITY)) s -= 30;
  if (HOT_DIRS.test(e.rel)) s += 8;
  if (/\.(test|spec)\.|__tests__|[\\/]tests?[\\/]|[\\/]mock[\\/]|fixtures?[\\/]/i.test(e.rel)) s -= 12;
  if (e.size > 120_000) s -= 25;
  else if (e.size > 40_000) s -= 8;
  else if (e.size < 200) s -= 6;
  return s;
}

function gitLog(cwd: string): Promise<string> {
  return new Promise((resolve) => {
    let out = '';
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn('git', ['-C', cwd, 'log', '--oneline', '-40'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: withSafeGit() });
    } catch {
      resolve('');
      return;
    }
    const t = setTimeout(() => child.kill(), 10000);
    child.stdout!.on('data', (d) => (out += d));
    child.on('error', () => resolve(''));
    child.on('close', () => {
      clearTimeout(t);
      resolve(out.trim());
    });
  });
}

/** The first `maxBytes` of a file as text, and whether the file is longer. */
async function readStart(file: string, maxBytes: number): Promise<{ text: string; cut: boolean }> {
  const handle = await fs.open(file, 'r');
  try {
    const { size } = await handle.stat();
    const buf = Buffer.alloc(Math.min(size, maxBytes));
    const { bytesRead } = await handle.read(buf, 0, buf.length, 0);
    return { text: buf.subarray(0, bytesRead).toString('utf8'), cut: size > bytesRead };
  } finally {
    await handle.close();
  }
}

function fence(rel: string): string {
  const ext = path.extname(rel).slice(1).toLowerCase();
  return ext && /^[a-z0-9]+$/.test(ext) ? ext : '';
}

export async function buildSnapshot(root: string, name: string, budgetChars = 300_000, perFileChars = 30_000): Promise<Snapshot> {
  const entries = await walk(root);
  const ranked = entries
    .map((e) => ({ e, s: score(e) }))
    .filter((x) => x.s > -50)
    .sort((a, b) => b.s - a.s || a.e.rel.localeCompare(b.e.rel));

  const parts: string[] = [];
  parts.push(`# Repository snapshot: ${name}`);
  parts.push(`Root: ${root}\nGenerated: ${new Date().toISOString()}\nFiles seen (after ignoring build output, dependencies and binaries): ${entries.length}`);

  const treeLines = entries.slice(0, 500).map((e) => `${e.rel} (${e.size} bytes)`);
  parts.push(`## Tree\n${treeLines.join('\n')}${entries.length > 500 ? `\n… ${entries.length - 500} more files` : ''}`);

  const log = await gitLog(root);
  if (log) parts.push(`## Recent git history\n${log}`);

  let used = parts.join('\n\n').length;
  let shown = 0;
  const fileParts: string[] = [];
  for (const { e } of ranked) {
    if (used >= budgetChars) break;
    const room = Math.min(perFileChars, budgetChars - used);
    if (room < 500) break;
    // Read no more than can be shown: a 400 MB data file in a small project would otherwise be loaded whole.
    let content: string;
    let cut = false;
    try {
      ({ text: content, cut } = await readStart(e.abs, room * 4));
    } catch {
      continue;
    }
    if (/\u0000/.test(content.slice(0, 2000))) continue; // binary after all
    let body = content;
    if (cut || body.length > room) body = `${body.slice(0, room)}\n… [truncated: the file is ${e.size} bytes]`;
    const block = `### ${e.rel}\n\`\`\`${fence(e.rel)}\n${body}\n\`\`\``;
    fileParts.push(block);
    used += block.length + 2;
    shown++;
  }
  parts.push(`## Files (${shown} of ${entries.length}, most relevant first)\n\n${fileParts.join('\n\n')}`);
  const text = parts.join('\n\n');
  return { text, fileCount: entries.length, shownCount: shown, chars: text.length };
}
