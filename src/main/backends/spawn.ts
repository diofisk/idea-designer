// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Launching npm-installed CLIs reliably on Windows. Adapted from the author's Council project
// (source/src/spawn.ts), where it is exercised daily against the same three CLIs.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, win32 } from 'node:path';

const isWin = process.platform === 'win32';

/** How a command will actually be launched. */
export interface Launch {
  file: string;
  prefix: string[];
  via: 'direct' | 'native' | 'node-shim' | 'cmd';
  resolved: string;
}

const cache = new Map<string, Launch>();
export function clearResolveCache(): void {
  cache.clear();
}

/** npm's Windows .cmd shims end with `... "%dp0%\node_modules\...\bin\x.js" %*`. */
function parseNpmShim(content: string): string | null {
  const m = content.match(/"%dp0%\\([^"\r\n]+)"\s+%\*/i) || content.match(/"%~dp0\\([^"\r\n]+)"\s+%\*/i);
  return m ? m[1] : null;
}

function isNodeScript(path: string): boolean {
  if (/\.(c|m)?js$/i.test(path)) return true;
  try {
    return /^#!.*\bnode\b/.test(readFileSync(path, { encoding: 'utf8' }).slice(0, 200));
  } catch {
    return false;
  }
}

/** Some npm packages only launch a native binary from a platform package; prefer that binary. */
function nativeBinaryFor(script: string): string | null {
  const arch = process.arch;
  const s = script.replace(/\//g, '\\');
  const idx = s.toLowerCase().lastIndexOf('\\node_modules\\');
  if (idx < 0) return null;
  const nm = s.slice(0, idx + '\\node_modules'.length);
  const candidates: string[] = [];
  if (/\\@openai\\codex\\bin\\codex\.js$/i.test(s)) {
    const triple = arch === 'arm64' ? 'aarch64-pc-windows-msvc' : 'x86_64-pc-windows-msvc';
    const pkg = arch === 'arm64' ? '@openai\\codex-win32-arm64' : '@openai\\codex-win32-x64';
    const rel = `${pkg}\\vendor\\${triple}\\bin\\codex.exe`;
    candidates.push(win32.join(nm, '@openai', 'codex', 'node_modules', rel), win32.join(nm, rel));
  } else if (/\\opencode-ai\\bin\\opencode(\.js)?$/i.test(s)) {
    const pkg = arch === 'arm64' ? 'opencode-windows-arm64' : 'opencode-windows-x64';
    candidates.push(
      win32.join(nm, 'opencode-ai', 'node_modules', pkg, 'bin', 'opencode.exe'),
      win32.join(nm, pkg, 'bin', 'opencode.exe'),
    );
  }
  return candidates.find((c) => existsSync(c)) || null;
}

function whereFirst(name: string): string {
  const r = spawnSync('where', [name], { encoding: 'utf8' });
  const lines = (r.stdout || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  return lines.find((l) => /\.(exe|com|cmd|bat)$/i.test(l)) || '';
}

/** Places the CLIs are commonly installed when they are not on the PATH a GUI app inherited. */
function knownLocations(name: string): string[] {
  const home = process.env.USERPROFILE || '';
  const appdata = process.env.APPDATA || join(home, 'AppData', 'Roaming');
  const local = process.env.LOCALAPPDATA || join(home, 'AppData', 'Local');
  const out: string[] = [];
  const dirs = [
    join(home, '.local', 'bin'),
    join(appdata, 'npm'),
    join(local, 'Programs', name),
    join(home, 'scoop', 'shims'),
    join(home, '.bun', 'bin'),
    join(home, '.opencode', 'bin'),
    join(home, '.codex', 'bin'),
  ];
  for (const dir of dirs) for (const ext of ['.exe', '.cmd', '.bat']) out.push(join(dir, name + ext));
  return out;
}

export function resolveLaunch(cmd: string): Launch {
  if (!isWin) return { file: cmd, prefix: [], via: 'direct', resolved: cmd };
  const hit = cache.get(cmd);
  if (hit) return hit;

  let found = '';
  if (/[\\/]/.test(cmd)) {
    if (existsSync(cmd)) found = cmd;
    else
      for (const ext of ['.exe', '.cmd', '.bat'])
        if (existsSync(cmd + ext)) {
          found = cmd + ext;
          break;
        }
  } else {
    found = whereFirst(cmd) || knownLocations(cmd).find((p) => existsSync(p)) || '';
  }
  if (!found) throw new Error(`'${cmd}' was not found on PATH. Install it, or put its full path under Settings, Advanced.`);

  let launch: Launch;
  if (/\.(cmd|bat)$/i.test(found)) {
    let resolvedShim: Launch | null = null;
    try {
      const rel = parseNpmShim(readFileSync(found, 'utf8'));
      if (rel) {
        const script = join(dirname(found), rel);
        const native = existsSync(script) ? nativeBinaryFor(script) : null;
        if (native) resolvedShim = { file: native, prefix: [], via: 'native', resolved: found };
        else if (existsSync(script) && isNodeScript(script)) {
          const localNode = join(dirname(found), 'node.exe');
          const node = existsSync(localNode) ? localNode : whereFirst('node');
          if (node && /\.exe$/i.test(node)) resolvedShim = { file: node, prefix: [script], via: 'node-shim', resolved: found };
        }
      }
    } catch {
      /* fall through to cmd.exe */
    }
    launch = resolvedShim || { file: found, prefix: [], via: 'cmd', resolved: found };
  } else launch = { file: found, prefix: [], via: 'direct', resolved: found };

  cache.set(cmd, launch);
  return launch;
}

function quoteCmd(arg: string): string {
  if (arg === '') return '""';
  if (/^[A-Za-z0-9_\-.\/:=\\@+,]+$/.test(arg)) return arg;
  return '"' + arg.replace(/"/g, '""') + '"';
}

export interface Spawned {
  child: ChildProcess;
  launch: Launch;
  argv: string[];
}

export function spawnCli(cmd: string, args: string[], opts: { cwd: string; env: NodeJS.ProcessEnv }): Spawned {
  const l = resolveLaunch(cmd);
  let child: ChildProcess;
  let argv: string[];
  if (l.via === 'cmd') {
    const line = [quoteCmd(l.file), ...args.map(quoteCmd)].join(' ');
    argv = [process.env.ComSpec || 'cmd.exe', '/d', '/s', '/c', `"${line}"`];
    child = spawn(argv[0], argv.slice(1), {
      cwd: opts.cwd,
      env: opts.env,
      windowsVerbatimArguments: true,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } else {
    argv = [l.file, ...l.prefix, ...args];
    child = spawn(argv[0], argv.slice(1), { cwd: opts.cwd, env: opts.env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  }
  return { child, launch: l, argv };
}

/** Kill a child and everything it spawned. */
export function killTree(child: ChildProcess): void {
  if (child.exitCode !== null || child.pid === undefined) return;
  try {
    if (isWin) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else child.kill('SIGTERM');
  } catch {
    /* already gone */
  }
}
