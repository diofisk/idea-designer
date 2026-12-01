// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import type { ChildProcess } from 'node:child_process';
import { killTree, spawnCli } from './spawn';

export type ProcResult = {
  code: number | null;
  stderr: string;
  raw: string[];
  timedOut: boolean;
  cancelled: boolean;
  startError?: string;
};

export type JsonlOpts = {
  cwd: string;
  env: NodeJS.ProcessEnv;
  stdin: string | null;
  timeoutSec: number;
  signal: AbortSignal;
  onJson: (o: Record<string, unknown>) => void;
};

/** Spawn a CLI that prints JSON lines, feed each parsed line to onJson, and settle on close. */
export function runJsonl(command: string, args: string[], opts: JsonlOpts): Promise<ProcResult> {
  return new Promise((resolve) => {
    let child: ChildProcess;
    try {
      child = spawnCli(command, args, { cwd: opts.cwd, env: opts.env }).child;
    } catch (e) {
      resolve({ code: null, stderr: '', raw: [], timedOut: false, cancelled: false, startError: e instanceof Error ? e.message : String(e) });
      return;
    }
    let buf = '';
    let stderr = '';
    const raw: string[] = [];
    let timedOut = false;
    let cancelled = false;
    let settled = false;

    const feed = (line: string) => {
      try {
        const o = JSON.parse(line) as Record<string, unknown>;
        if (o && typeof o === 'object') opts.onJson(o);
      } catch {
        if (raw.length < 100) raw.push(line);
      }
    };
    const finish = (code: number | null, startError?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      opts.signal.removeEventListener('abort', onAbort);
      resolve({ code, stderr, raw, timedOut, cancelled, startError });
    };
    const onAbort = () => {
      cancelled = true;
      killTree(child);
    };
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, Math.max(10, opts.timeoutSec) * 1000);

    child.stdout!.setEncoding('utf8');
    child.stdout!.on('data', (chunk: string) => {
      buf += chunk;
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (line) feed(line);
      }
    });
    child.stderr!.setEncoding('utf8');
    child.stderr!.on('data', (c: string) => {
      stderr = (stderr + c).slice(-20000);
    });
    child.on('error', (e) => finish(null, e.message));
    child.on('close', (code) => {
      if (buf.trim()) feed(buf.trim());
      finish(code);
    });

    if (opts.signal.aborted) onAbort();
    else opts.signal.addEventListener('abort', onAbort, { once: true });

    if (opts.stdin !== null) {
      child.stdin!.on('error', () => {});
      child.stdin!.end(opts.stdin, 'utf8');
    } else child.stdin!.end();
  });
}

/** Run a command and capture everything it prints. For version checks and model listings. */
export function capture(
  command: string,
  args: string[],
  cwd: string,
  timeoutMs = 30000,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ code: number | null; out: string; error?: string }> {
  return new Promise((resolve) => {
    let child: ChildProcess;
    try {
      child = spawnCli(command, args, { cwd, env }).child;
    } catch (e) {
      resolve({ code: null, out: '', error: e instanceof Error ? e.message : String(e) });
      return;
    }
    let out = '';
    const t = setTimeout(() => killTree(child), timeoutMs);
    child.stdout!.on('data', (d) => (out += d));
    child.stderr!.on('data', (d) => (out += d));
    child.on('error', (e) => resolve({ code: null, out, error: e.message }));
    child.on('close', (code) => {
      clearTimeout(t);
      resolve({ code, out });
    });
    child.stdin!.end();
  });
}

/** The most informative lines of a CLI's stderr: skip warnings and log noise, keep errors. */
export function stderrCause(stderr: string): string {
  const lines = stderr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return '';
  const errors = lines.filter(
    (l) =>
      /\b(error|not supported|not found|not logged in|unauthorized|forbidden|invalid|unknown (option|argument)|unexpected argument|refused|denied|rate limit|quota)\b/i.test(l) &&
      !/^WARNING/i.test(l),
  );
  const pick = (errors.length ? errors : lines).slice(-4);
  return pick
    .join('\n')
    .replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z\s+ERROR\s+\S+:\s*/gm, '')
    .slice(-1200);
}

export function lastLine(out: string): string {
  return (
    out
      .trim()
      .split(/\r?\n/)
      .filter((l) => l.trim() && !/^WARNING/i.test(l))
      .pop() || ''
  ).slice(0, 160);
}
