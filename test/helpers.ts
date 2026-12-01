// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Shared fixtures for the tests: temp folders and scratch git repos with fixed authors and dates.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { RunRecord } from '../src/main/types';

const made: string[] = [];

/** A fresh temp folder, removed by `cleanup()`. */
export function tempDir(prefix = 'idt-'): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  return dir;
}

export function cleanup(): void {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
}

export function write(root: string, rel: string, text: string): string {
  const file = path.join(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text, 'utf8');
  return file;
}

let clock = Date.parse('2026-01-01T10:00:00Z');

/** Runs git in `dir` with a fixed identity, no signing and a date that moves one minute per call. */
export function gitIn(dir: string, args: string[]): string {
  clock += 60_000;
  const date = new Date(clock).toISOString();
  return execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', '-C', dir, ...args], {
    encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** The time of the last gitIn() call, as the tests' "now". */
export function gitClock(): string {
  return new Date(clock).toISOString();
}

/** A scratch repository with one commit holding `files`. */
export function scratchRepo(files: Record<string, string>): string {
  const dir = tempDir('idt-repo-');
  gitIn(dir, ['init', '-q', '-b', 'main']);
  for (const [rel, text] of Object.entries(files)) write(dir, rel, text);
  gitIn(dir, ['add', '-A']);
  gitIn(dir, ['commit', '-q', '-m', 'initial']);
  return dir;
}

/** Writes the files and commits them with the message; returns the new commit's full sha. */
export function commit(dir: string, message: string, files: Record<string, string>): string {
  for (const [rel, text] of Object.entries(files)) write(dir, rel, text);
  gitIn(dir, ['add', '-A']);
  gitIn(dir, ['commit', '-q', '-m', message]);
  return head(dir);
}

export function head(dir: string): string {
  return gitIn(dir, ['rev-parse', 'HEAD']).trim();
}

/** A minimal run record; `over` sets what the test cares about. */
export function runRecord(over: Partial<RunRecord> = {}): RunRecord {
  const now = '2026-01-01T09:00:00.000Z';
  return {
    id: '20260101090000-test',
    createdAt: now,
    updatedAt: now,
    idea: 'make it better',
    backend: 'claude',
    model: 'test-model',
    project: { path: 'C:\\nowhere', name: 'nowhere', kind: 'local', source: 'C:\\nowhere' },
    status: 'done',
    step: null,
    stats: {},
    ...over,
  };
}

/** Saves a run record as `<dir>/<id>.json`, as the app stores them. */
export function saveRecord(dir: string, run: RunRecord): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${run.id}.json`), JSON.stringify(run, null, 2), 'utf8');
}
