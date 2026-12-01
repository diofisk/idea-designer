// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { encodeScript, installCommand, loginCommand, setupStatuses, setupStep, terminalArgs, terminalScript, withToolPaths, type SetupFacts } from '../src/main/setup';
import type { BackendId, EngineInfo } from '../src/main/types';

const NOTHING: SetupFacts = { cli: { claude: '', codex: '', opencode: '' }, claudeVersion: '', claudeLogin: false, hasApiKey: false, hasEnvKey: false, hasCodexKey: false, hasNode: false };

function engine(backend: BackendId, more: Partial<EngineInfo> = {}): EngineInfo {
  return { backend, label: backend, command: backend, installed: false, version: '', models: [], modelsSource: '', note: '', loginHint: '', checkedAt: '', ...more };
}

const by = (list: ReturnType<typeof setupStatuses>, id: BackendId) => list.find((s) => s.backend === id)!;

test('a clean machine: nothing installed, nothing ready, OpenCode asks for Node.js', () => {
  const all = setupStatuses([engine('claude', { installed: true }), engine('codex'), engine('opencode')], NOTHING);
  assert.deepEqual(all.map((s) => s.backend), ['claude', 'codex', 'opencode']);
  for (const s of all) {
    assert.equal(s.installed, false, s.backend);
    assert.equal(s.ready, false, s.backend);
  }
  // The Claude engine ships inside the app, but that is not the person's own Claude Code.
  assert.match(by(all, 'claude').detail, /not installed/);
  assert.equal(by(all, 'opencode').needsNode, true);
  assert.equal(by(all, 'codex').needsNode, false);
});

test('Claude: installed is not ready; a sign-in or a key is', () => {
  const engines = [engine('claude', { installed: true })];
  const installed = { ...NOTHING, cli: { ...NOTHING.cli, claude: 'C:\\Users\\a\\.local\\bin\\claude.exe' }, claudeVersion: '2.1.322 (Claude Code)' };
  const a = by(setupStatuses(engines, installed), 'claude');
  assert.equal(a.installed, true);
  assert.equal(a.signedIn, false);
  assert.equal(a.ready, false);
  assert.match(a.detail, /Sign in to finish/);
  assert.equal(a.version, '2.1.322 (Claude Code)');

  const b = by(setupStatuses(engines, { ...installed, claudeLogin: true }), 'claude');
  assert.equal(b.ready, true);
  assert.match(b.detail, /your Claude account/);

  // A key alone is enough: the engine is bundled, so Claude Code need not be installed.
  const c = by(setupStatuses(engines, { ...NOTHING, hasApiKey: true }), 'claude');
  assert.equal(c.installed, false);
  assert.equal(c.ready, true);
  assert.match(c.detail, /API key saved in Settings/);

  // The key in the environment outranks the sign-in, and the line says which one is used.
  const d = by(setupStatuses(engines, { ...installed, claudeLogin: true, hasEnvKey: true }), 'claude');
  assert.match(d.detail, /ANTHROPIC_API_KEY/);
});

test('Codex: installed and not logged in is not ready', () => {
  const out = by(setupStatuses([engine('codex', { installed: true, version: 'codex-cli 0.164.0', login: 'Not logged in' })], NOTHING), 'codex');
  assert.equal(out.installed, true);
  assert.equal(out.signedIn, false);
  assert.equal(out.ready, false);
  const ok = by(setupStatuses([engine('codex', { installed: true, login: 'Logged in using ChatGPT' })], NOTHING), 'codex');
  assert.equal(ok.ready, true);
});

test('OpenCode: ready once installed, sign-in unknown', () => {
  const out = by(setupStatuses([engine('opencode', { installed: true, version: '1.18.3' })], NOTHING), 'opencode');
  assert.equal(out.ready, true);
  assert.equal(out.signedIn, null);
  assert.equal(out.needsNode, false);
});

test('install commands are the vendors own', () => {
  assert.equal(installCommand('claude'), 'irm https://claude.ai/install.ps1 | iex');
  assert.equal(installCommand('codex'), 'irm https://chatgpt.com/codex/install.ps1 | iex');
  // Pinned to the 1.x line the app drives; 2.x is another package.
  assert.equal(installCommand('opencode'), 'npm install -g opencode-ai@1');
});

test('sign-in uses the full path once the CLI is found, quoted for PowerShell', () => {
  assert.equal(loginCommand('claude', ''), 'claude auth login');
  assert.equal(loginCommand('codex', 'C:\\Users\\a b\\AppData\\Roaming\\npm\\codex.cmd'), "& 'C:\\Users\\a b\\AppData\\Roaming\\npm\\codex.cmd' login");
  assert.equal(loginCommand('opencode', "C:\\Users\\O'Neil\\opencode.cmd"), "& 'C:\\Users\\O''Neil\\opencode.cmd' auth login");
});

test('a step that cannot run says why', () => {
  assert.throws(() => setupStep('claude', 'login', NOTHING), /Install it first/);
  assert.throws(() => setupStep('opencode', 'install', NOTHING), /Node\.js/);
  const step = setupStep('opencode', 'install', { ...NOTHING, hasNode: true });
  assert.equal(step.command, 'npm install -g opencode-ai@1');
  assert.equal(step.bypass, false);
  // Only Codex's installer is documented with the execution policy lifted.
  assert.equal(setupStep('codex', 'install', NOTHING).bypass, true);
  assert.equal(setupStep('claude', 'install', NOTHING).bypass, false);
});

test('the terminal shows the command, runs it, and gets it as an encoded script', () => {
  const step = setupStep('claude', 'install', NOTHING);
  const script = terminalScript(step);
  assert.match(script, /Write-Host ' {2}irm https:\/\/claude\.ai\/install\.ps1 \| iex'/);
  assert.ok(script.split('\n').includes('irm https://claude.ai/install.ps1 | iex'));
  const args = terminalArgs(step);
  assert.deepEqual(args.slice(0, 2), ['-NoExit', '-EncodedCommand']);
  assert.equal(Buffer.from(args[2], 'base64').toString('utf16le'), script);
  assert.deepEqual(terminalArgs(setupStep('codex', 'install', NOTHING)).slice(0, 4), ['-NoExit', '-ExecutionPolicy', 'Bypass', '-EncodedCommand']);
  assert.equal(Buffer.from(encodeScript('a|b'), 'base64').toString('utf16le'), 'a|b');
});

test('the terminal PATH gains the install folders once, whatever the key is called', () => {
  const env = withToolPaths({ Path: 'C:\\Windows', USERPROFILE: 'C:\\Users\\a', APPDATA: 'C:\\Users\\a\\AppData\\Roaming', ProgramFiles: 'C:\\Program Files' });
  assert.equal(env.Path, 'C:\\Windows;C:\\Users\\a\\.local\\bin;C:\\Users\\a\\AppData\\Roaming\\npm;C:\\Program Files\\nodejs');
  assert.equal(env.PATH, undefined);
  const again = withToolPaths(env);
  assert.equal(again.Path, env.Path);
});

// The Windows installer installs the same tools through build/setup-tools.ps1; the commands must not drift apart.
const TOOLS_SCRIPT = path.join(process.cwd(), 'build', 'setup-tools.ps1');

test('the installer script runs the same commands as the app, for the switches the installer page passes', () => {
  const script = readFileSync(TOOLS_SCRIPT, 'utf8');
  for (const id of ['claude', 'codex', 'opencode'] as const) assert.ok(script.includes(`Run '${installCommand(id)}'`), `install command of ${id}`);
  for (const id of ['claude', 'codex'] as const) assert.ok(script.includes(`Run '${loginCommand(id, '')}'`), `sign-in command of ${id}`);
  // Windows PowerShell reads a script without a byte-order mark in the system code page.
  assert.ok([...script].every((ch) => ch === '\n' || ch === '\r' || (ch >= ' ' && ch <= '~')), 'plain ASCII');
  const page = readFileSync(path.join(process.cwd(), 'build', 'installer.nsh'), 'utf8');
  for (const name of ['Claude', 'Codex', 'OpenCode']) {
    assert.ok(page.includes(`"$1 -${name}"`), `the installer passes -${name}`);
    assert.ok(script.includes(`[switch]$${name},`), `the script takes -${name}`);
  }
});

test('the installer script parses and, on a dry run, prints every command and runs none', { skip: process.platform !== 'win32' }, () => {
  const dry = (...tools: string[]) => spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', TOOLS_SCRIPT, ...tools, '-DryRun'], { encoding: 'utf8' });
  const all = dry('-Claude', '-Codex', '-OpenCode');
  assert.equal(all.status, 0, all.stderr);
  for (const line of ['> irm https://claude.ai/install.ps1 | iex', '> irm https://chatgpt.com/codex/install.ps1 | iex', '> npm install -g opencode-ai@1', '> claude auth login', '> codex login']) {
    assert.ok(all.stdout.includes(line), line);
  }
  // Only what was ticked.
  const one = dry('-Codex');
  assert.ok(one.stdout.includes('chatgpt.com/codex'));
  assert.ok(!one.stdout.includes('claude.ai/install'));
  assert.ok(!one.stdout.includes('opencode-ai'));
});
