// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { query, type Options, type SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import path from 'node:path';
import type { StepStats } from '../types';
import { toolRefusal } from './readonly';
import type { Backend, StepHooks, StepOutcome, StepRequest } from './types';

const READ_ONLY_TOOLS = ['Read', 'Glob', 'Grep', 'Bash'];
const READ_ONLY_ALLOW = [
  'Read',
  'Glob',
  'Grep',
  'Bash(git log:*)',
  'Bash(git ls-files:*)',
  'Bash(git status:*)',
  'Bash(git show:*)',
  'Bash(git diff:*)',
  'Bash(git branch:*)',
  'Bash(git shortlog:*)',
  'Bash(ls:*)',
  'Bash(dir:*)',
  'Bash(tree:*)',
  'Bash(find:*)',
  'Bash(wc:*)',
  'Bash(head:*)',
  'Bash(tail:*)',
  'Bash(cat:*)',
  // The model writes compound commands (cd ... && find ... | head). Every part must be allowed or the whole
  // command is denied silently under dontAsk, and the agent then gives up on git history. Keep this list
  // covering the read-only helpers it reaches for.
  'Bash(cd:*)',
  'Bash(pwd:*)',
  'Bash(echo:*)',
  'Bash(grep:*)',
  'Bash(rg:*)',
  'Bash(sort:*)',
  'Bash(uniq:*)',
  'Bash(cut:*)',
  // No awk or sed: both can write files and run commands (awk system(), sed w/e), and Read and Grep cover the reading.
  // git remote and git tag only in their listing forms: the bare prefixes also allow set-url, add, remove and -d.
  'Bash(file:*)',
  'Bash(stat:*)',
  'Bash(du:*)',
  'Bash(git rev-parse:*)',
  'Bash(git remote)',
  'Bash(git remote -v)',
  'Bash(git remote get-url:*)',
  'Bash(git tag)',
  'Bash(git tag -l:*)',
  'Bash(git tag --list:*)',
  'Bash(git blame:*)',
  'Bash(git describe:*)',
];
const READ_ONLY_DENY = [
  'Bash(rm:*)',
  'Bash(git push:*)',
  'Bash(git commit:*)',
  'Bash(git checkout:*)',
  'Bash(git reset:*)',
  'Bash(git clean:*)',
  'Bash(npm:*)',
  'Bash(curl:*)',
  'Bash(sed:*)',
  'Bash(awk:*)',
  'Bash(tee:*)',
  'Bash(mv:*)',
  'Bash(cp:*)',
  'Bash(mkdir:*)',
  'Bash(touch:*)',
];

export function describeTool(name: string, input: Record<string, unknown>, cwd: string): string {
  // A path outside the project (a PDF part in the cache) shows as its file name.
  const rel = (p: unknown) => {
    if (typeof p !== 'string') return '';
    const r = path.relative(cwd, p);
    return !r ? p : r.startsWith('..') || path.isAbsolute(r) ? path.basename(p) : r;
  };
  switch (name) {
    case 'Read':
      return `Read ${rel(input.file_path)}`;
    case 'Glob':
      return `Glob ${String(input.pattern ?? '')}${input.path ? ` in ${rel(input.path)}` : ''}`;
    case 'Grep':
      return `Grep "${String(input.pattern ?? '')}"${input.path ? ` in ${rel(input.path)}` : ''}`;
    case 'Bash':
      return `$ ${String(input.command ?? '')}`;
    default:
      return name;
  }
}

export const claudeBackend: Backend = {
  id: 'claude',
  supportsSchema: true,
  needsSnapshot: false,

  async run(req: StepRequest, hooks: StepHooks): Promise<StepOutcome> {
    const abort = new AbortController();
    let timedOut = false;
    const onAbort = () => abort.abort();
    if (req.signal.aborted) abort.abort();
    else req.signal.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => {
      timedOut = true;
      abort.abort();
    }, Math.max(10, req.timeoutSec) * 1000);

    const options: Options = {
      cwd: req.cwd,
      model: req.model,
      effort: req.effort,
      maxTurns: req.maxTurns,
      maxBudgetUsd: req.budgetUsd,
      abortController: abort,
      includePartialMessages: true,
      // Isolation mode: never load the target project's .claude/settings.json. Its hooks (Stop, PreToolUse)
      // and MCP servers belong to the project's own sessions and have blocked read-only exploration before
      // (a Stop hook refused to let the agent finish, and its complaint became the "brief"). The explore prompt
      // reads CLAUDE.md explicitly, so nothing is lost by not auto-loading it.
      settingSources: [],
      persistSession: false,
      permissionMode: 'dontAsk',
      env: req.env as Record<string, string | undefined>,
      stderr: (data: string) => hooks.log(`[${req.step}] ${data.trimEnd()}`),
      systemPrompt: req.system,
    };
    if (req.tools === 'read-only') {
      options.tools = READ_ONLY_TOOLS;
      options.allowedTools = READ_ONLY_ALLOW;
      options.disallowedTools = READ_ONLY_DENY;
      if (req.extraDirs?.length) options.additionalDirectories = req.extraDirs;
      // The allow list above is a prefix match with no knowledge of flags (git log --output=…, find -delete,
      // git branch -D, sort --compress-program all pass it), and Read, Glob and Grep are allowed for any path. This
      // hook runs before every tool call and refuses what readonly.ts says is not read-only or not in the project;
      // a refusal here outranks the allow list. If the hook itself fails, the call is blocked, not let through.
      const dirs = [req.cwd, ...(req.extraDirs ?? [])];
      options.hooks = {
        PreToolUse: [
          {
            onFailure: 'block',
            hooks: [
              async (input) => {
                if (input.hook_event_name !== 'PreToolUse') return {};
                const reason = toolRefusal(input.tool_name, input.tool_input, req.cwd, dirs);
                if (!reason) return {};
                const what = describeTool(input.tool_name, (input.tool_input ?? {}) as Record<string, unknown>, req.cwd);
                hooks.onActivity('error', `Refused: ${what} (${reason})`);
                hooks.log(`[${req.step}] refused ${what}: ${reason}`);
                return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } };
              },
            ],
          },
        ],
      };
    } else {
      options.tools = [];
    }
    if (req.schema) options.outputFormat = { type: 'json_schema', schema: req.schema as Record<string, unknown> };
    if (req.executablePath) options.pathToClaudeCodeExecutable = req.executablePath;

    const started = Date.now();
    let lastText = '';
    let finalText = '';
    const messages: string[] = [];
    let structured: unknown;
    let stats: StepStats = { costUsd: 0, durationMs: 0, turns: 0 };
    // Assigned inside the message callback, so keep the declared type wide for the checks below.
    let resultError = null as string | null;

    const onMessage = (m: SDKMessage): void => {
      if (m.type === 'system' && m.subtype === 'init') {
        hooks.onActivity('info', `Claude Code · ${m.model}`);
        return;
      }
      if (m.type === 'stream_event') {
        const ev = m.event as { type: string; delta?: { type?: string; text?: string } };
        if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && ev.delta.text) hooks.onDelta(ev.delta.text);
        return;
      }
      if (m.type === 'assistant') {
        const blocks = m.message.content as Array<{ type: string; name?: string; input?: Record<string, unknown>; text?: string }>;
        let text = '';
        for (const b of blocks) {
          if (b.type === 'tool_use' && b.name && b.name !== 'StructuredOutput') hooks.onActivity('tool', describeTool(b.name, b.input ?? {}, req.cwd));
          else if (b.type === 'text' && b.text) text += b.text;
        }
        if (text.trim()) {
          lastText = text;
          messages.push(text);
        }
        return;
      }
      if (m.type === 'result') {
        stats = {
          costUsd: m.total_cost_usd ?? 0,
          durationMs: m.duration_ms ?? Date.now() - started,
          turns: m.num_turns ?? 0,
          inputTokens: m.usage?.input_tokens,
          outputTokens: m.usage?.output_tokens,
        };
        // Every tool call the read-only rules turned down, the allow list's refusals included. A count that grows
        // from one version to the next means the agent is being starved of something it needs.
        const denials = (m as { permission_denials?: unknown[] }).permission_denials?.length ?? 0;
        if (denials) hooks.log(`[${req.step}] ${denials} tool call${denials === 1 ? '' : 's'} refused in this step`);
        if (m.subtype === 'success' && m.is_error) {
          // The turn ended on an API error (no credit, a bad key, a retired model, a rate limit): `result` is the
          // error text, and taking it for the answer once would make "Credit balance is too low" the brief.
          resultError = `the API returned an error: ${(m.result ?? '').trim() || 'no details'}`;
        } else if (m.subtype === 'success') {
          finalText = m.result ?? '';
          structured = m.structured_output;
        } else {
          const errs = (m as { errors?: string[] }).errors ?? [];
          resultError = `${m.subtype}${errs.length ? `: ${errs.join('; ')}` : ''}`;
        }
      }
    };

    let thrown: string | null = null;
    try {
      for await (const m of query({ prompt: req.prompt, options })) onMessage(m);
    } catch (err) {
      thrown = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timer);
      req.signal.removeEventListener('abort', onAbort);
    }
    stats.durationMs = stats.durationMs || Date.now() - started;

    if (req.signal.aborted) return { text: '', stats, error: 'cancelled', errorKind: 'cancelled' };
    if (timedOut) return { text: '', stats, error: `timed out after ${req.timeoutSec}s`, errorKind: 'timeout' };
    if (resultError) {
      const kind = resultError.startsWith('error_max_budget_usd')
        ? 'budget'
        : resultError.startsWith('error_max_turns')
          ? 'turns'
          : resultError.startsWith('error_max_structured_output_retries')
            ? 'schema'
            : 'other';
      return { text: finalText || lastText, messages, stats, error: resultError, errorKind: kind };
    }
    if (thrown) return { text: '', stats, error: thrown, errorKind: 'other' };
    return { text: finalText.trim() ? finalText : lastText, messages, structured, stats };
  },
};
