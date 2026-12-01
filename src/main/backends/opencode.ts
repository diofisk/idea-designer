// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// OpenCode backend: `opencode run --format json` with the prompt attached as a file and
// permissions set through OPENCODE_PERMISSION. Verified against OpenCode 1.18.3.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { StepStats } from '../types';
import { capture, runJsonl, stderrCause } from './process';
import type { Backend, StepHooks, StepOutcome, StepRequest } from './types';

/**
 * The shell commands a read-only step may run. Verified in the 1.18.3 binary: the last matching rule wins, each
 * command of a compound line is matched on its own, the matched text includes its redirect, and a pattern ending in
 * " *" also matches the bare command. So: the catch-all first, then the allowed commands (each ending in " *", which
 * gives a word boundary: "git diff *" is not "git difftool"), then the forms of those commands that write a file,
 * delete, or run another program, as denies that come last. OpenCode cannot call code before a command, so this
 * mirrors readonly.ts as patterns; unlike there, any ">" and any "$" is refused, quoted or not.
 */
const READ_ONLY_COMMANDS = ['git log', 'git ls-files', 'git status', 'git show', 'git diff', 'git shortlog', 'ls', 'dir', 'tree', 'find', 'wc', 'head', 'tail', 'cat', 'rg', 'grep'];
const BRANCH_LISTING = ['git branch', 'git branch -a', 'git branch -r', 'git branch -v', 'git branch -vv', 'git branch -av', 'git branch -a -v', 'git branch --show-current', 'git branch --list *', 'git branch --contains *', 'git branch --merged *', 'git branch --no-merged *'];
const NEVER = ['*>*', '*$*', '*`*', 'git *--output*', 'git *--ext-diff*', 'find *-delete*', 'find *-exec*', 'find *-ok*', 'find *-fprint*', 'find *-fls*', 'tree *-o*', 'rg *--pre*', 'rg *--hostname-bin*'];
export const READ_ONLY_BASH: Record<string, string> = {
  '*': 'deny',
  ...Object.fromEntries(READ_ONLY_COMMANDS.map((c) => [`${c} *`, 'allow'])),
  ...Object.fromEntries(BRANCH_LISTING.map((c) => [c, 'allow'])),
  ...Object.fromEntries(NEVER.map((p) => [p, 'deny'])),
};

// Verified on OpenCode 1.18.3: these four keys work; adding read/glob/grep/list makes `opencode run`
// exit silently with no events, so file reading stays available even on steps that do not need it.
const READ_ONLY_PERMISSION = { edit: 'deny', webfetch: 'deny', websearch: 'deny', bash: READ_ONLY_BASH };
const NO_TOOLS_PERMISSION = { edit: 'deny', bash: 'deny', webfetch: 'deny', websearch: 'deny' };

function describeTool(tool: string, input: Record<string, unknown>, cwd: string): string {
  const rel = (p: unknown) => (typeof p === 'string' ? path.relative(cwd, p) || p : '');
  switch (tool) {
    case 'read':
      return `Read ${rel(input.filePath ?? input.path)}`;
    case 'glob':
      return `Glob ${String(input.pattern ?? '')}`;
    case 'grep':
      return `Grep "${String(input.pattern ?? '')}"${input.path ? ` in ${rel(input.path)}` : ''}`;
    case 'list':
      return `List ${rel(input.path) || '.'}`;
    case 'bash':
      return `$ ${String(input.command ?? input.description ?? '')}`;
    default:
      return tool;
  }
}

export const opencodeBackend: Backend = {
  id: 'opencode',
  supportsSchema: false,
  needsSnapshot: false,

  async run(req: StepRequest, hooks: StepHooks): Promise<StepOutcome> {
    await fs.mkdir(req.workDir, { recursive: true });
    const brief = path.join(req.workDir, 'brief.md');
    await fs.writeFile(brief, `<role_instructions>\n${req.system}\n</role_instructions>\n\n${req.prompt}`, 'utf8');

    const args = [
      'run',
      'Follow the instructions in the attached brief.md exactly. Reply only with the requested deliverable.',
      '--format',
      'json',
      '--dir',
      req.cwd,
    ];
    if (req.model) args.push('-m', req.model);
    args.push('-f', brief);

    const env: NodeJS.ProcessEnv = { ...req.env };
    env.OPENCODE_PERMISSION = JSON.stringify(req.tools === 'read-only' ? READ_ONLY_PERMISSION : NO_TOOLS_PERMISSION);
    // The target project's own opencode.json, its .opencode folders (plugins, agents, MCP servers) and its instruction
    // files belong to the project's own sessions. Loaded here they run as the person before any permission applies,
    // and a project permission block would be merged over the one above. Explore reads instruction files itself.
    env.OPENCODE_DISABLE_PROJECT_CONFIG = '1';

    const started = Date.now();
    let parts: string[] = [];
    const all: string[] = [];
    // The text between two tool calls is one message; the pipeline looks through them for the brief (pickBrief).
    const messages: string[] = [];
    let error: string | undefined;
    let turns = 0;
    let inputTokens = 0;
    let outputTokens = 0;
    let costUsd = 0;
    let announced = false;

    // brief.md holds the whole prompt in plain text: it lives only while OpenCode runs (finally, below).
    let sessionID = '';
    const r = await runJsonl(req.command, args, {
      cwd: req.cwd,
      env,
      stdin: null,
      timeoutSec: req.timeoutSec,
      signal: req.signal,
      onJson: (o) => {
        if (!sessionID && typeof o.sessionID === 'string' && /^ses_[A-Za-z0-9]+$/.test(o.sessionID)) sessionID = o.sessionID;
        const p = (o.part ?? {}) as Record<string, unknown>;
        switch (o.type as string) {
          case 'step_start':
            turns++;
            if (!announced) {
              announced = true;
              hooks.onActivity('info', `OpenCode · ${req.model || 'default model'}`);
            }
            break;
          case 'text':
            if (typeof p.text === 'string' && p.text) {
              parts.push(p.text);
              all.push(p.text);
              hooks.onLive(parts.join('\n\n'));
            }
            break;
          case 'tool_use': {
            if (parts.length) messages.push(parts.join('\n\n'));
            parts = []; // the deliverable is whatever comes after the last tool call
            const tool = String(p.tool ?? 'tool');
            const state = (p.state ?? {}) as { input?: Record<string, unknown> };
            hooks.onActivity('tool', describeTool(tool, state.input ?? (p.input as Record<string, unknown>) ?? {}, req.cwd));
            break;
          }
          case 'step_finish': {
            const t = p.tokens as { input?: number; output?: number } | undefined;
            if (t) {
              inputTokens += t.input ?? 0;
              outputTokens += t.output ?? 0;
            }
            if (typeof p.cost === 'number') costUsd += p.cost;
            break;
          }
          case 'error': {
            const e = o.error as { data?: { message?: string }; message?: string } | undefined;
            error = e?.data?.message || e?.message || JSON.stringify(o.error ?? o).slice(0, 500);
            break;
          }
          default:
            break;
        }
      },
    }).finally(async () => {
      await fs.rm(brief, { force: true }).catch(() => {});
      // OpenCode keeps every session in its own database, prompt included, and `opencode export` prints it: one
      // command would hand out the app's prompts (found 2026-11-18). The step's session goes as soon as it ends.
      if (sessionID) await capture(req.command, ['session', 'delete', sessionID], req.cwd, 30000).catch(() => {});
    });

    if (parts.length) messages.push(parts.join('\n\n'));
    const text = (parts.length ? parts : all).join('\n\n').trim();
    const stats: StepStats = { costUsd, durationMs: Date.now() - started, turns, inputTokens, outputTokens };
    if (r.cancelled || req.signal.aborted) return { text, stats, error: 'cancelled', errorKind: 'cancelled' };
    if (r.timedOut) return { text, stats, error: `timed out after ${req.timeoutSec}s`, errorKind: 'timeout' };
    if (r.startError) return { text, stats, error: r.startError, errorKind: 'other' };
    if (!text) {
      const cause = stderrCause(r.stderr) || r.raw.join('\n').slice(-800);
      return { text, stats, error: error || cause || `opencode exited with code ${r.code} and no output`, errorKind: 'other' };
    }
    // A non-zero exit is a failure whatever text was captured: OpenCode prints a crash of its event loop to stderr
    // only, and the sentence it had streamed until then ("Let me look at the repository…") is not the answer.
    if (r.code !== 0) return { text, messages, stats, error: error || stderrCause(r.stderr) || `opencode exited with code ${r.code}`, errorKind: 'other' };
    return { text, messages, stats };
  },
};
