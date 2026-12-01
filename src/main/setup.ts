// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// First-run setup: for each engine, whether the person's own CLI is installed and signed in, the command that installs
// it and the command that signs in. The app never installs or signs in by itself and never sees a password or a
// token: each step opens a terminal window the person can watch, running the vendor's own command, and the sign-in
// happens in the vendor's own flow. Free of Electron, so the commands and the states are tested.
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import type { BackendId, EngineInfo, SetupAction, SetupDetailId, SetupStatus } from './types';
import { BACKEND_IDS, BACKEND_LABEL } from './types';

/**
 * The vendors' own install commands for Windows, checked on 2026-11-11 against:
 * - Claude Code: code.claude.com/docs/en/setup ("Windows PowerShell"). No administrator rights, no Node.js.
 * - Codex: the README of github.com/openai/codex, which wraps the same line in `powershell -ExecutionPolicy ByPass`.
 * - OpenCode: npm only on Windows. Pinned to the 1.x line this app drives (`opencode run --format json`,
 *   OPENCODE_PERMISSION, checked against 1.18.3); the 2.x CLI is a different package (`@opencode/cli`) and untested.
 * Re-check them when a vendor changes its installer.
 */
const INSTALL: Record<BackendId, { command: string; bypass?: boolean }> = {
  claude: { command: 'irm https://claude.ai/install.ps1 | iex' },
  codex: { command: 'irm https://chatgpt.com/codex/install.ps1 | iex', bypass: true },
  opencode: { command: 'npm install -g opencode-ai@1' },
};

/** What each CLI is given to sign in; each one opens the vendor's own sign-in. */
const LOGIN_ARGS: Record<BackendId, string> = { claude: 'auth login', codex: 'login', opencode: 'auth login' };

const NEEDS: Record<BackendId, string> = {
  claude: 'Needs a paid Claude plan (Pro, Max, Team or Enterprise) or an Anthropic API key, which you can add in Settings instead. Anthropic bills your own account.',
  codex: 'Needs a ChatGPT plan that includes Codex (Plus, Pro, Business, Edu or Enterprise). OpenAI bills your own account.',
  opencode: 'Its own opencode/* models are free and need no account; other providers need their own sign-in.',
};

/** What the main process found on this machine, gathered fresh for every check. */
export type SetupFacts = {
  /** Full path of the person's own copy of each CLI; '' when none was found. */
  cli: Record<BackendId, string>;
  /** What `claude --version` printed; '' when Claude Code is not installed. */
  claudeVersion: string;
  /** Claude Code has a stored sign-in on this machine. */
  claudeLogin: boolean;
  hasApiKey: boolean;
  hasEnvKey: boolean;
  /** An OpenAI API key for Codex is saved in Settings. */
  hasCodexKey: boolean;
  /** npm was found, so OpenCode can be installed. */
  hasNode: boolean;
};

/** A path as a PowerShell literal. */
function psQuote(s: string): string {
  return `'${s.replace(/'/g, "''")}'`;
}

export function installCommand(id: BackendId): string {
  return INSTALL[id].command;
}

/**
 * The sign-in command. With the CLI's full path when it is known: a terminal opened right after an install does not
 * have the new folder on its PATH yet, and `claude` alone would not be found.
 */
export function loginCommand(id: BackendId, cliPath: string): string {
  return cliPath ? `& ${psQuote(cliPath)} ${LOGIN_ARGS[id]}` : `${id} ${LOGIN_ARGS[id]}`;
}

/** One engine as the wizard shows it. The Claude engine itself ships with the app, so a sign-in or a key is enough. */
export function setupStatuses(engines: EngineInfo[], f: SetupFacts): SetupStatus[] {
  return BACKEND_IDS.map((id): SetupStatus => {
    const e = engines.find((x) => x.backend === id);
    const base = { backend: id, needs: NEEDS[id], installCommand: installCommand(id), loginCommand: loginCommand(id, f.cli[id]), needsNode: false };
    if (id === 'claude') {
      const installed = Boolean(f.cli.claude);
      const signedIn = f.hasApiKey || f.hasEnvKey || f.claudeLogin;
      const [detailId, detail]: [SetupDetailId, string] = f.hasApiKey
        ? ['apiKey', 'Ready: it will use the API key saved in Settings.']
        : f.hasEnvKey
          ? ['envKey', 'Ready: it will use the API key in ANTHROPIC_API_KEY.']
          : f.claudeLogin
            ? ['claudeLogin', 'Ready: signed in with your Claude account.']
            : installed
              ? ['signIn', 'Claude Code is installed. Sign in to finish.']
              : ['notInstalled', 'Claude Code is not installed yet.'];
      return { ...base, installed, version: f.claudeVersion, signedIn, ready: signedIn, detail, detailId };
    }
    const installed = Boolean(e?.installed);
    if (id === 'codex') {
      const signedIn = installed && (f.hasCodexKey || !/not logged in/i.test(e?.login ?? ''));
      const [detailId, detail]: [SetupDetailId, string] = !installed
        ? ['notInstalled', 'Codex is not installed yet.']
        : f.hasCodexKey
          ? ['apiKey', 'Ready: it will use the API key saved in Settings.']
          : signedIn
            ? ['signedIn', 'Ready: signed in.']
            : ['signIn', 'Codex is installed. Sign in to finish.'];
      return { ...base, installed, version: e?.version ?? '', signedIn: installed ? signedIn : false, ready: installed && signedIn, detail, detailId };
    }
    const needsNode = !installed && !f.hasNode;
    const [detailId, detail]: [SetupDetailId, string] = installed
      ? ['freeReady', 'Ready: its free models need no sign-in.']
      : needsNode
        ? ['needsNode', 'OpenCode is not installed, and Node.js was not found. Install Node.js first, then check again.']
        : ['npmReady', 'OpenCode is not installed yet. It installs through npm, which is on this computer.'];
    return { ...base, installed, version: e?.version ?? '', signedIn: null, ready: installed, detail, detailId, needsNode };
  });
}

export type SetupStep = { title: string; command: string; bypass: boolean };

/** The one command an Install or Sign in button runs, or a plain reason why it cannot run yet. */
export function setupStep(id: BackendId, action: SetupAction, f: SetupFacts): SetupStep {
  const label = BACKEND_LABEL[id];
  if (action === 'install') {
    if (id === 'opencode' && !f.hasNode) throw new Error('OpenCode installs through npm, which comes with Node.js. Install Node.js from nodejs.org, then press Check again.');
    return { title: `installing ${label} with its own installer`, command: INSTALL[id].command, bypass: Boolean(INSTALL[id].bypass) };
  }
  if (!f.cli[id]) throw new Error(`${label} was not found on this computer. Install it first, then press Check again.`);
  return { title: `signing in to ${label}`, command: loginCommand(id, f.cli[id]), bypass: false };
}

/** What the terminal runs: it says what it is doing and shows the command before running it. */
export function terminalScript(step: SetupStep): string {
  return [
    `$Host.UI.RawUI.WindowTitle = 'Idea Designer setup'`,
    `Write-Host ${psQuote(`Idea Designer: ${step.title}. The command is:`)} -ForegroundColor Cyan`,
    `Write-Host ${psQuote(`  ${step.command}`)}`,
    `Write-Host ''`,
    step.command,
    `Write-Host ''`,
    `Write-Host 'When this has finished, close this window and go back to Idea Designer.' -ForegroundColor Cyan`,
  ].join('\n');
}

/** PowerShell takes a whole script as base64 of UTF-16, which no quoting rule of any shell can break. */
export function encodeScript(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64');
}

export function terminalArgs(step: SetupStep): string[] {
  return ['-NoExit', ...(step.bypass ? ['-ExecutionPolicy', 'Bypass'] : []), '-EncodedCommand', encodeScript(terminalScript(step))];
}

/**
 * The folders the installers put the CLIs in, added to PATH for the terminal: the app's own PATH dates from when it
 * started, so a CLI installed a minute ago would not be found by the next command.
 */
export function withToolPaths(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const out = { ...env };
  const key = Object.keys(out).find((k) => k.toLowerCase() === 'path') ?? 'Path';
  const home = out.USERPROFILE || os.homedir();
  const extra = [
    path.join(home, '.local', 'bin'),
    path.join(out.APPDATA || path.join(home, 'AppData', 'Roaming'), 'npm'),
    path.join(out.ProgramFiles || 'C:\\Program Files', 'nodejs'),
  ];
  const have = (out[key] ?? '').split(';').map((p) => p.trim().toLowerCase());
  out[key] = [out[key] ?? '', ...extra.filter((p) => !have.includes(p.toLowerCase()))].filter(Boolean).join(';');
  return out;
}

/**
 * Opens a PowerShell window of its own that stays open, so the person sees what ran and what it answered. Through
 * `cmd /c start`, because Node's `detached` gives a child no console at all on Windows: PowerShell then exits with
 * code 0 having run nothing (seen 2026-11-11). Every argument is a fixed word or base64, so cmd has nothing to
 * misread, and the hidden cmd is gone as soon as the window is up.
 */
export function openTerminal(step: SetupStep, env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const line = `/d /c start "Idea Designer setup" powershell.exe ${terminalArgs(step).join(' ')}`;
    const child = spawn('cmd.exe', [line], { windowsVerbatimArguments: true, stdio: 'ignore', windowsHide: true, env: withToolPaths(env), cwd: os.homedir() });
    child.once('error', (err) => reject(new Error(`Could not open a terminal window: ${err.message}`)));
    child.once('exit', (code) => (code === 0 ? resolve() : reject(new Error(`Could not open a terminal window (cmd exited with code ${code}).`))));
  });
}
