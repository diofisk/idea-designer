// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// What "read-only" means for a step's tools, in one place and with no I/O, so a table of commands can test it.
//
// The engines' own allow lists are prefix matches with no knowledge of flags: `git log` allows
// `git log --output=src/main.ts`, `find` allows `-delete` and `-exec`, `git branch` allows `-D`, `sort` allows
// `--compress-program`. A target project can ask for exactly those through its own files (a README the agent reads),
// so every shell command is also checked here, and every file read is checked against the folders the step may see.
// The Claude engine calls this from a PreToolUse hook (claude.ts); OpenCode cannot call code, so opencode.ts
// mirrors the same rules as deny patterns.
import os from 'node:os';
import path from 'node:path';

type Word = { text: string; quoted: boolean };
type Part = { words: Word[]; redirects: { op: string; target: string }[] };

const REFUSE = (why: string) => `${why} Only read-only commands run in this step.`;

/**
 * Splits a shell command into its simple commands (on `&&`, `||`, `;`, `|`, `&` and newlines outside quotes), each as
 * words with their output redirects taken out. Returns a reason instead when the command uses something that cannot
 * be checked: a variable expansion, a process substitution, an unfinished quote.
 */
function parse(command: string): { parts: Part[]; nested: string[] } | string {
  const parts: Part[] = [];
  const nested: string[] = [];
  let words: Word[] = [];
  let redirects: Part['redirects'] = [];
  let cur = '';
  let curQuoted = false;
  let has = false;
  let pendingRedirect: string | null = null;

  const endWord = () => {
    if (!has) return;
    if (pendingRedirect !== null) {
      redirects.push({ op: pendingRedirect, target: cur });
      pendingRedirect = null;
    } else {
      words.push({ text: cur, quoted: curQuoted });
    }
    cur = '';
    curQuoted = false;
    has = false;
  };
  const endPart = () => {
    endWord();
    if (words.length || redirects.length) parts.push({ words, redirects });
    words = [];
    redirects = [];
  };
  /** The body of `$( … )` starting after the opening parenthesis; returns the index of the closing one. */
  const substitution = (from: number): number => {
    let depth = 1;
    let i = from;
    for (; i < command.length && depth > 0; i++) {
      if (command[i] === '(') depth++;
      else if (command[i] === ')') depth--;
    }
    if (depth !== 0) return -1;
    nested.push(command.slice(from, i - 1));
    return i - 1;
  };
  /** `$` at position i, outside single quotes: an expansion is refused, `$(…)` is collected, a bare `$` is text. */
  const dollar = (i: number): number | string => {
    const next = command[i + 1] ?? '';
    if (next === '(') {
      if (command[i + 2] === '(') return REFUSE('It uses shell arithmetic, which cannot be checked.');
      const end = substitution(i + 2);
      if (end < 0) return REFUSE('It has an unfinished $( … ).');
      cur += '$()';
      has = true;
      return end;
    }
    if (/[A-Za-z_{?#@*!0-9-]/.test(next)) return REFUSE('It expands a shell variable, which could reveal a secret from the environment.');
    cur += '$';
    has = true;
    return i;
  };

  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === "'") {
      const end = command.indexOf("'", i + 1);
      if (end < 0) return REFUSE('It has an unfinished quote.');
      cur += command.slice(i + 1, end);
      curQuoted = true;
      has = true;
      i = end;
    } else if (c === '"') {
      let j = i + 1;
      for (; j < command.length && command[j] !== '"'; j++) {
        if (command[j] === '\\' && j + 1 < command.length) {
          cur += command[++j];
        } else if (command[j] === '$') {
          const r = dollar(j);
          if (typeof r === 'string') return r;
          j = r;
        } else if (command[j] === '`') {
          return REFUSE('It uses backticks to run a command inside another.');
        } else {
          cur += command[j];
        }
      }
      if (j >= command.length) return REFUSE('It has an unfinished quote.');
      curQuoted = true;
      has = true;
      i = j;
    } else if (c === '\\') {
      if (i + 1 < command.length) cur += command[++i];
      has = true;
    } else if (c === '$') {
      const r = dollar(i);
      if (typeof r === 'string') return r;
      i = r;
    } else if (c === '`') {
      return REFUSE('It uses backticks to run a command inside another.');
    } else if (c === '>' || c === '<') {
      if (command[i + 1] === '(') return REFUSE('It uses process substitution, which cannot be checked.');
      if (c === '<') {
        // Input redirects and here-documents only read.
        endWord();
        while (command[i + 1] === '<') i++;
        pendingRedirect = '<';
        continue;
      }
      // A file descriptor right before the operator (2>, 1>>) belongs to it, not to the command's words.
      const fd = has && /^\d+$/.test(cur) ? cur : cur === '&' ? '&' : '';
      if (fd) {
        cur = '';
        has = false;
      } else {
        endWord();
      }
      let op = `${fd}>`;
      if (command[i + 1] === '>') {
        op += '>';
        i++;
      }
      if (command[i + 1] === '&') {
        // 2>&1, >&2: one stream joined to another, nothing written to a file.
        const m = /^&(\d+|-)/.exec(command.slice(i + 1));
        if (m) {
          i += m[0].length;
          continue;
        }
        op += '&';
        i++;
      }
      pendingRedirect = op;
    } else if (c === '&' && command[i + 1] === '>') {
      // &> file: both streams to a file.
      endWord();
      cur = '&';
      has = true;
    } else if (c === ';' || c === '\n' || c === '|' || c === '&') {
      if ((c === '|' || c === '&') && command[i + 1] === c) i++;
      endPart();
    } else if (c === ' ' || c === '\t' || c === '\r') {
      endWord();
    } else if (c === '(' || c === ')' || c === '{' || c === '}') {
      // Grouping: treat the brackets as separators so each command inside is checked on its own.
      if ((c === '{' || c === '}') && has) {
        cur += c;
      } else {
        endPart();
      }
    } else {
      cur += c;
      has = true;
    }
  }
  if (pendingRedirect !== null && !has) return REFUSE('It has a redirect with no target.');
  endPart();
  return { parts, nested };
}

/** Letters of a cluster of short flags (`-avv` → "avv"); empty for anything else. */
const shortFlags = (w: string) => (/^-[A-Za-z]+$/.test(w) ? w.slice(1) : '');
const hasLong = (args: string[], ...names: string[]) => args.some((a) => names.some((n) => a === n || a.startsWith(`${n}=`)));
const hasShort = (args: string[], letters: string) => args.some((a) => [...shortFlags(a)].some((l) => letters.includes(l)));

const GIT_GLOBAL_WITH_VALUE = new Set(['-C']);
const GIT_GLOBAL_PLAIN = new Set(['--no-pager', '--no-optional-locks', '--literal-pathspecs', '--no-replace-objects']);
const BRANCH_PATTERN_FLAGS = ['--list', '--contains', '--no-contains', '--merged', '--no-merged', '--points-at'];
const BRANCH_VALUE_FLAGS = ['--sort', '--format', '--color', '--column', '--abbrev'];

function gitRefusal(args: string[]): string | null {
  let i = 0;
  for (; i < args.length && args[i].startsWith('-'); i++) {
    if (GIT_GLOBAL_WITH_VALUE.has(args[i])) i++;
    else if (!GIT_GLOBAL_PLAIN.has(args[i])) return REFUSE(`The git option ${args[i]} can change what git runs.`);
  }
  const sub = args[i] ?? '';
  const rest = args.slice(i + 1);
  if (sub === 'difftool' || sub === 'mergetool') return REFUSE(`git ${sub} runs another program.`);
  if (hasLong(rest, '--output')) return REFUSE('--output writes a file.');
  if (hasLong(rest, '--ext-diff', '--open-files-in-pager')) return REFUSE('That option runs another program.');
  if (sub === 'branch') {
    if (hasShort(rest, 'dDmMcCfut') || hasLong(rest, '--delete', '--move', '--copy', '--force', '--set-upstream-to', '--unset-upstream', '--edit-description', '--track', '--no-track', '--create-reflog')) {
      return REFUSE('That form of git branch changes branches; use git branch, -a, -r, -v or --list to look at them.');
    }
    // A bare name creates a branch. A name is fine only as the pattern or commit of a listing flag.
    const listing = hasLong(rest, ...BRANCH_PATTERN_FLAGS) || hasShort(rest, 'l');
    const positional = rest.filter((a, k) => !a.startsWith('-') && !BRANCH_VALUE_FLAGS.includes(rest[k - 1] ?? ''));
    if (positional.length && !listing) return REFUSE('git branch with a name creates a branch; use git branch --list <pattern> to look for one.');
  }
  if (sub === 'tag') {
    const listing = hasLong(rest, '--list', '--contains', '--no-contains', '--merged', '--no-merged', '--points-at') || hasShort(rest, 'ln');
    if (hasShort(rest, 'dasfuFm') || hasLong(rest, '--delete', '--annotate', '--sign', '--force', '--file', '--message')) return REFUSE('That form of git tag changes tags.');
    if (rest.some((a) => !a.startsWith('-')) && !listing) return REFUSE('git tag with a name creates a tag; use git tag --list <pattern>.');
  }
  if (sub === 'remote') {
    const verb = rest.find((a) => !a.startsWith('-'));
    if (verb && verb !== 'get-url') return REFUSE(`git remote ${verb} changes the remotes or contacts them; use git remote -v.`);
  }
  return null;
}

/** A reason when one simple command is not read-only; null when it is. */
function partRefusal(part: Part): string | null {
  for (const r of part.redirects) {
    if (r.op === '<') continue;
    if (r.target === '/dev/null' || r.target === 'NUL' || r.target === 'nul') continue;
    return REFUSE('It writes to a file with a redirect (>).');
  }
  const texts = part.words.map((w) => w.text);
  if (texts.some((t) => /^\/proc(\/|$)/.test(t))) return REFUSE('It reads /proc, which holds the environment of running programs.');
  // Leading VAR=value words set the environment of the command that follows.
  if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(texts[0] ?? '') && !part.words[0].quoted) return REFUSE('It sets a shell variable.');
  const cmd = path.posix.basename((texts[0] ?? '').replace(/\\/g, '/')).replace(/\.exe$/i, '');
  const args = texts.slice(1);
  switch (cmd) {
    case 'env':
    case 'printenv':
    case 'set':
    case 'export':
    case 'declare':
    case 'typeset':
    case 'compgen':
      return REFUSE(`${cmd} shows the environment, which may hold a secret.`);
    case 'git':
      return gitRefusal(args);
    case 'find':
      if (args.some((a) => /^-(delete|exec|execdir|ok|okdir|fprint|fprint0|fprintf|fls)$/.test(a))) return REFUSE('That find action deletes files, writes a file or runs a program.');
      return null;
    case 'sort':
      if (hasShort(args, 'o') || hasLong(args, '--output')) return REFUSE('sort -o writes a file.');
      if (hasLong(args, '--compress-program')) return REFUSE('--compress-program runs another program.');
      return null;
    case 'tree':
      if (hasShort(args, 'o') || hasLong(args, '--output')) return REFUSE('tree -o writes a file.');
      return null;
    case 'rg':
      if (args.some((a) => a.startsWith('--pre') || a.startsWith('--hostname-bin'))) return REFUSE('That rg option runs another program.');
      return null;
    case 'uniq':
      if (args.filter((a) => !a.startsWith('-')).length > 1) return REFUSE('uniq with a second file name writes that file.');
      return null;
    default:
      return null;
  }
}

/**
 * A reason when a shell command is not read-only, in words the model can act on; null when it may run. The engine's
 * own allow list still decides which commands exist at all: this only adds what a prefix match cannot see.
 */
export function bashNotReadOnly(command: string): string | null {
  const parsed = parse(command);
  if (typeof parsed === 'string') return parsed;
  for (const part of parsed.parts) {
    const why = partRefusal(part);
    if (why) return why;
  }
  for (const inner of parsed.nested) {
    const why = bashNotReadOnly(inner);
    if (why) return why;
  }
  return null;
}

const WIN = process.platform === 'win32';

/** An absolute, normalised path for a path as a tool names it: `/c/Users/x` (Git Bash), `~`, or relative to `cwd`. */
export function resolveToolPath(p: string, cwd: string): string {
  let s = p.trim();
  if (WIN) {
    const drive = /^\/([A-Za-z])(\/|$)/.exec(s) ?? /^\/(?:mnt|cygdrive)\/([A-Za-z])(\/|$)/.exec(s);
    if (drive) s = `${drive[1].toUpperCase()}:\\${s.slice(drive[0].length)}`;
  }
  if (s === '~' || s.startsWith('~/') || s.startsWith('~\\')) s = path.join(os.homedir(), s.slice(1));
  return path.resolve(cwd, s);
}

/** True when `file` is one of `dirs` or inside one; case-insensitive on Windows. */
export function insideDirs(file: string, dirs: string[], cwd: string): boolean {
  const norm = (x: string) => (WIN ? x.toLowerCase() : x);
  const target = norm(resolveToolPath(file, cwd));
  return dirs.some((d) => {
    const rel = path.relative(norm(path.resolve(d)), target);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  });
}

/** The part of a glob pattern before its first wildcard: the folder the search starts from. */
function globBase(pattern: string): string {
  const cut = pattern.search(/[*?[{]/);
  const fixed = cut < 0 ? pattern : pattern.slice(0, cut);
  const slash = Math.max(fixed.lastIndexOf('/'), fixed.lastIndexOf('\\'));
  return cut < 0 ? fixed : slash < 0 ? '' : fixed.slice(0, slash + 1);
}

/**
 * A reason when a tool call of a read-only step must not run: a shell command that is not read-only, or a file read
 * or search outside the folders the step may see (`dirs`: the project, and the cache of its PDF parts).
 */
export function toolRefusal(tool: string, input: unknown, cwd: string, dirs: string[]): string | null {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const str = (k: string) => (typeof o[k] === 'string' ? (o[k] as string) : '');
  const outside = (p: string) => `${p} is outside the project. This step reads only the project folder.`;
  switch (tool) {
    case 'Bash':
      return bashNotReadOnly(str('command'));
    case 'Read': {
      const p = str('file_path');
      return p && !insideDirs(p, dirs, cwd) ? outside(p) : null;
    }
    case 'Glob':
    case 'Grep': {
      const base = str('path') || cwd;
      if (!insideDirs(base, dirs, cwd)) return outside(base);
      if (tool === 'Glob') {
        // A pattern can itself be absolute or climb out: check where it starts, and refuse a `..` after a wildcard.
        const pattern = str('pattern');
        const start = globBase(pattern);
        if (start && !insideDirs(resolveToolPath(start, resolveToolPath(base, cwd)), dirs, cwd)) return outside(pattern);
        const wild = pattern.search(/[*?[{]/);
        if (wild >= 0 && /(^|[\\/])\.\.([\\/]|$)/.test(pattern.slice(wild))) return outside(pattern);
      }
      return null;
    }
    default:
      return null;
  }
}
