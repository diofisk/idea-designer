// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Codex CLI backend: `codex exec --json` in a read-only sandbox, prompt on stdin.
// Flags verified against codex-cli 0.164.0; event shapes follow the author's Council parser.
import { existsSync, promises as fs, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { StepStats } from '../types';
import { runJsonl, stderrCause } from './process';
import type { Backend, StepHooks, StepOutcome, StepRequest } from './types';

type Item = { id?: string; type?: string; text?: string; command?: string; query?: string; message?: string; status?: string };

/**
 * The Windows sandbox mode the user chose in ~/.codex/config.toml ([windows] sandbox = "elevated" | "unelevated").
 * `--ignore-user-config` drops it, and without it Codex logs "Windows sandbox selection: disabled" and every
 * command fails, so it is passed back explicitly. Null when nothing is configured.
 */
export function codexWindowsSandbox(): string | null {
  if (process.platform !== 'win32') return null;
  try {
    const home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
    const toml = readFileSync(path.join(home, 'config.toml'), 'utf8');
    let inWindows = false;
    for (const line of toml.split(/\r?\n/)) {
      const section = /^\s*\[([^\]]+)\]\s*$/.exec(line);
      if (section) {
        inWindows = section[1].trim() === 'windows';
        continue;
      }
      if (!inWindows) continue;
      const m = /^\s*sandbox\s*=\s*"([^"]+)"/.exec(line);
      if (m) return m[1];
    }
    return null;
  } catch {
    return null;
  }
}

/** Codex validates --output-schema in OpenAI strict mode: every object must close itself and require all of its keys. */
function strictify(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(strictify);
  if (!node || typeof node !== 'object') return node;
  const o = { ...(node as Record<string, unknown>) };
  for (const k of Object.keys(o)) o[k] = strictify(o[k]);
  if (o.type === 'object' && o.properties && typeof o.properties === 'object') {
    o.additionalProperties = false;
    o.required = Object.keys(o.properties as Record<string, unknown>);
  }
  return o;
}

export const codexBackend: Backend = {
  id: 'codex',
  supportsSchema: true,
  // Without a configured Windows sandbox Codex cannot launch commands, so read-only steps then get
  // the repository snapshot in the prompt instead of relying on the shell.
  get needsSnapshot(): boolean {
    return process.platform === 'win32' && !codexWindowsSandbox();
  },

  async run(req: StepRequest, hooks: StepHooks): Promise<StepOutcome> {
    await fs.mkdir(req.workDir, { recursive: true });
    const last = path.join(req.workDir, 'last-message.txt');
    // The work folder is reused (every smoke test, every handoff switch): a capture left by an earlier call must
    // never be read as this call's answer when Codex fails before writing its own.
    await fs.rm(last, { force: true });
    const args = [
      'exec',
      '--json',
      '--color',
      'never',
      '--skip-git-repo-check',
      '--ignore-user-config',
      '--ignore-rules',
      '--ephemeral',
      '--sandbox',
      'read-only',
      '-C',
      req.cwd,
      '-o',
      last,
      '-c',
      'approval_policy=never',
      '-c',
      'web_search=disabled',
    ];
    if (req.model) args.push('-m', req.model);
    if (req.effort) args.push('-c', `model_reasoning_effort=${req.effort}`);
    const sandbox = codexWindowsSandbox();
    if (sandbox) args.push('-c', `windows.sandbox=${sandbox}`);
    if (req.schema) {
      const schemaPath = path.join(req.workDir, 'schema.json');
      await fs.writeFile(schemaPath, JSON.stringify(strictify(req.schema), null, 2), 'utf8');
      args.push('--output-schema', schemaPath);
    }
    args.push('-');

    const toolNote =
      req.tools === 'none'
        ? '\n\nYou do not need to run any commands for this task. Answer from the material given.'
        : codexBackend.needsSnapshot
          ? '\n\nA snapshot of the repository is included in the task. Work from it as if you had read the files yourself. You may try read-only shell commands, but if the sandbox blocks them, continue from the snapshot and never report the block as a finding.'
          : '\n\nYou are in a read-only sandbox: read files and run read-only commands freely, but you cannot write anything.';
    const stdin = `<role_instructions>\n${req.system}${toolNote}\n</role_instructions>\n\n${req.prompt}`;

    const started = Date.now();
    const messages: string[] = [];
    const shown = new Set<string>();
    let error: string | undefined;
    let turns = 0;
    let inputTokens = 0;
    let outputTokens = 0;
    let announced = false;

    const showCommand = (it: Item) => {
      if (!it.command) return;
      const key = it.id ?? it.command;
      if (shown.has(key)) return;
      shown.add(key);
      // Codex on Windows wraps every command in a full powershell.exe invocation; show only the command itself.
      const cmd = it.command
        .replace(/^"?[^"\s]*(?:powershell|pwsh)(?:\.exe)?"?\s+(?:-NoProfile\s+)?-Command\s+/i, '')
        .replace(/^(["'])([\s\S]*)\1$/, '$2')
        .slice(0, 400);
      hooks.onActivity('tool', `$ ${cmd}`);
    };

    const r = await runJsonl(req.command, args, {
      cwd: req.cwd,
      env: req.env,
      stdin,
      timeoutSec: req.timeoutSec,
      signal: req.signal,
      onJson: (o) => {
        const type = o.type as string;
        const it = (o.item ?? {}) as Item;
        switch (type) {
          case 'thread.started':
            if (!announced) {
              announced = true;
              hooks.onActivity('info', `Codex · ${req.model || 'default model'}`);
            }
            break;
          case 'item.started':
          case 'item.updated':
            if (it.type === 'command_execution') showCommand(it);
            else if (it.type === 'agent_message' && typeof it.text === 'string' && it.text) hooks.onLive([...messages, it.text].join('\n\n'));
            else if (it.type === 'web_search') hooks.onActivity('info', 'searching the web');
            break;
          case 'item.completed':
            turns++;
            if (it.type === 'agent_message' && typeof it.text === 'string') {
              messages.push(it.text);
              hooks.onLive(messages.join('\n\n'));
            } else if (it.type === 'command_execution') showCommand(it);
            else if (it.type === 'web_search') hooks.onActivity('info', `searched: ${it.query ?? ''}`);
            else if (it.type === 'error') hooks.onActivity('error', String(it.message ?? 'warning'));
            else if (it.type === 'file_change') hooks.onActivity('error', 'tried to change a file (blocked by the read-only sandbox)');
            break;
          case 'turn.completed': {
            const u = (o.usage ?? {}) as { input_tokens?: number; output_tokens?: number };
            inputTokens += u.input_tokens ?? 0;
            outputTokens += u.output_tokens ?? 0;
            break;
          }
          case 'turn.failed':
            error = ((o.error as { message?: string } | undefined)?.message as string) || 'turn failed';
            break;
          case 'error': {
            const msg = String(o.message ?? 'error');
            if (/^Reconnecting/i.test(msg)) hooks.onActivity('info', msg);
            else error = msg;
            break;
          }
          default:
            break;
        }
      },
    });

    let text = (messages[messages.length - 1] ?? '').trim();
    if (!text && existsSync(last)) {
      try {
        text = (await fs.readFile(last, 'utf8')).trim();
      } catch {
        /* ignore */
      }
    }
    const stats: StepStats = { costUsd: 0, durationMs: Date.now() - started, turns, inputTokens, outputTokens };
    if (r.cancelled || req.signal.aborted) return { text, stats, error: 'cancelled', errorKind: 'cancelled' };
    if (r.timedOut) return { text, stats, error: `timed out after ${req.timeoutSec}s`, errorKind: 'timeout' };
    if (r.startError) return { text, stats, error: r.startError, errorKind: 'other' };
    if (!text) {
      const cause = stderrCause(r.stderr) || r.raw.join('\n').slice(-800);
      return { text, stats, error: error || cause || `codex exited with code ${r.code} and no output`, errorKind: 'other' };
    }
    // A non-zero exit is a failure whatever text was captured: an opening remark before a crash is not the answer.
    if (r.code !== 0) return { text, messages, stats, error: error || stderrCause(r.stderr) || `codex exited with code ${r.code}`, errorKind: 'other' };
    return { text, messages, stats };
  },
};
