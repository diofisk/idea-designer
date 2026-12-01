// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { BackendId, EngineInfo, SmokeResult } from '../types';
import { BACKEND_IDS, BACKEND_LABEL } from '../types';
import { BACKEND_NOTES, CATALOG_VERIFIED_ON, STATIC_MODELS, discoverCodexModels, discoverOpencodeModels } from './catalog';
import { claudeBackend } from './claude';
import { codexBackend, codexWindowsSandbox } from './codex';
import { opencodeBackend } from './opencode';
import { capture, lastLine, stderrCause } from './process';
import { clearResolveCache, resolveLaunch } from './spawn';
import type { Backend, StepRequest } from './types';

export function getBackend(id: BackendId): Backend {
  if (id === 'codex') return codexBackend;
  if (id === 'opencode') return opencodeBackend;
  return claudeBackend;
}

export type DetectContext = {
  commands: Record<BackendId, string>;
  workDir: string;
  claudeLogin: string;
  /** An OpenAI API key for Codex is saved in Settings: it signs Codex in whatever `codex login status` says. */
  codexKey: boolean;
  /** The environment OpenCode lists its models in, with the provider keys saved in Settings. */
  opencodeEnv: NodeJS.ProcessEnv;
};

/** Version checks, login state where a CLI can tell us, and the live model list where available. */
export async function detectEngines(ctx: DetectContext): Promise<EngineInfo[]> {
  clearResolveCache();
  await fs.mkdir(ctx.workDir, { recursive: true });
  return Promise.all(
    BACKEND_IDS.map(async (id): Promise<EngineInfo> => {
      const info: EngineInfo = {
        backend: id,
        label: BACKEND_LABEL[id],
        command: ctx.commands[id],
        installed: false,
        version: '',
        models: STATIC_MODELS[id],
        modelsSource: `built-in list, verified ${CATALOG_VERIFIED_ON}`,
        note: BACKEND_NOTES[id].note,
        loginHint: BACKEND_NOTES[id].loginHint,
        checkedAt: new Date().toISOString(),
      };
      if (id === 'claude') {
        info.installed = true;
        info.version = 'bundled with the app';
        info.login = ctx.claudeLogin;
        if (/no credentials/i.test(ctx.claudeLogin)) info.error = 'No API key saved and no Claude Code login found.';
        return info;
      }
      try {
        resolveLaunch(ctx.commands[id]);
      } catch (e) {
        info.error = e instanceof Error ? e.message : String(e);
        return info;
      }
      const v = await capture(ctx.commands[id], ['--version'], ctx.workDir, 30000);
      if (v.error || v.code !== 0) {
        info.error = v.error || (stderrCause(v.out) || `exit code ${v.code}`).slice(0, 300);
        return info;
      }
      info.installed = true;
      info.version = lastLine(v.out);
      if (id === 'codex') {
        const l = await capture(ctx.commands[id], ['login', 'status'], ctx.workDir, 20000);
        info.login = ctx.codexKey ? 'OpenAI API key saved in Settings (used instead of the Codex login)' : lastLine(l.out);
        if (/not logged in/i.test(info.login)) info.error = 'Installed but not logged in. Run `codex login` in a terminal.';
        if (process.platform === 'win32') {
          const sandbox = codexWindowsSandbox();
          info.login += sandbox
            ? ` · Windows sandbox: ${sandbox}`
            : ' · no Windows sandbox in ~/.codex/config.toml, so exploration uses a repository snapshot';
        }
        const live = await discoverCodexModels();
        if (live?.length) {
          info.models = live;
          info.modelsSource = 'your account, from ~/.codex/models_cache.json';
        }
      }
      if (id === 'opencode') {
        const live = await discoverOpencodeModels(ctx.commands[id], ctx.workDir, ctx.opencodeEnv);
        if (live?.length) {
          info.models = live;
          info.modelsSource = `opencode models, ${live.length} available`;
        }
      }
      return info;
    }),
  );
}

/** The word the read-only smoke test hides in a file; the engine can only reply with it by opening the file. */
const SMOKE_WORD = 'PINEAPPLE';

/**
 * One tiny real call. Spends a little usage; call on purpose. With `readOnly`, the call is a read-only step that has
 * to open a file in its scratch folder: it passes only if the engine's file reading works under the read-only rules
 * (the hook on Claude, the permission patterns on OpenCode, the sandbox on Codex).
 */
export async function smokeEngine(
  id: BackendId,
  base: Pick<StepRequest, 'model' | 'env' | 'command' | 'executablePath' | 'workDir' | 'cwd'>,
  readOnly = false,
): Promise<SmokeResult> {
  const backend = getBackend(id);
  const started = Date.now();
  const refused: string[] = [];
  if (readOnly) await fs.writeFile(path.join(base.cwd, 'smoke-note.txt'), `The word is ${SMOKE_WORD}.\n`, 'utf8');
  const out = await backend.run(
    {
      ...base,
      step: 'smoke',
      prompt: readOnly
        ? 'Open the file smoke-note.txt in the current folder with your file-reading tool. Reply with exactly the one word it names, in capitals, and nothing else.'
        : 'Reply with exactly the single word: OK',
      system: 'You are a connectivity test. Follow the instruction exactly and reply with nothing else.',
      effort: 'low',
      tools: readOnly ? 'read-only' : 'none',
      maxTurns: readOnly ? 6 : 3,
      budgetUsd: 0.5,
      timeoutSec: 240,
      signal: new AbortController().signal,
    },
    {
      onDelta() {},
      onLive() {},
      onActivity(kind, text) {
        if (kind === 'error') refused.push(text);
      },
      log() {},
    },
  );
  const ms = Date.now() - started;
  if (out.error) return { ok: false, text: out.text, ms, error: out.error };
  if (!readOnly) return { ok: /\bOK\b/i.test(out.text), text: out.text.slice(0, 200), ms };
  const ok = out.text.toUpperCase().includes(SMOKE_WORD);
  return { ok, text: out.text.slice(0, 200), ms, error: ok ? undefined : refused[0] ?? 'the reply did not name the word in the file, so the file was not read' };
}
