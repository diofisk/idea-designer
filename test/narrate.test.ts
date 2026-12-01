// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { narrate } from '../src/renderer/narrate';

/** Every wording of a line: the counter only picks among phrasings. */
const all = (kind: string, text: string): string[] => Array.from({ length: 6 }, (_, n) => narrate(kind, text, n));

// What the engines really send (describeTool in backends/claude.ts, and Codex's "$ command" lines).
const TOOL_LINES = [
  'Read prompts/judge.md',
  'Read src/main/pipeline.ts',
  'Read src\\renderer\\runActions.ts',
  'Read README.md',
  'Read CLAUDE.md',
  'Read package.json',
  'Read build/icon.png',
  'Read rulebook.part-003.pdf',
  'Read src/renderer/index.html',
  'Read docs/ideas/2026-11-10-find-out-which-designs-got-built.design.md',
  'Read src/main/main.ts',
  'Glob **/*.md',
  'Glob src/**/*.ts in src',
  'Glob *.{png,jpg}',
  'Grep "findReusableBrief" in src/main',
  'Grep "\\bjudge\\b.*verdict"',
  'Grep "^## "',
  '$ git log --oneline -40',
  '$ cd /c/Users/someone/Projects/thing && git log --format=\'%h|%s\' | head',
  '$ git show 992f683 --stat',
  '$ git status',
  '$ ls -la src/main',
  '$ find . -name "*.ts" 2>/dev/null | wc -l',
  '$ cat prompts/rubric.md',
  '$ wc -l src/main/*.ts',
  'TodoWrite',
];

test('no tool line shows a path, a file ending or a command', () => {
  for (const line of TOOL_LINES) {
    for (const said of all('tool', line)) {
      assert.ok(said.length > 8, `${line} -> ${said}`);
      assert.ok(!/[\\/]/.test(said), `a path in: ${line} -> ${said}`);
      assert.ok(!/\.(md|ts|json|png|pdf|html|js)\b/i.test(said), `a file ending in: ${line} -> ${said}`);
      assert.ok(!/\$ |--|\bgit\b|\bgrep\b|\bglob\b/i.test(said), `a command in: ${line} -> ${said}`);
      assert.ok(!said.includes('someone'), `a folder of the person's in: ${said}`);
    }
  }
});

test('the detail that shows it is not random survives: names and searched words', () => {
  assert.ok(all('tool', 'Read src/main/pipeline.ts').every((s) => s.includes('“pipeline”')));
  assert.ok(all('tool', 'Read src\\renderer\\runActions.ts').every((s) => s.includes('“run actions”')));
  assert.ok(all('tool', 'Read prompts/judge.md').every((s) => s.includes('“judge”')));
  // A name that says nothing alone is told by its folder.
  assert.ok(all('tool', 'Read src/main/main.ts').every((s) => s.includes('“main”') && s.includes('heart')));
  assert.ok(all('tool', 'Read rulebook.part-003.pdf').every((s) => s.includes('“rulebook”')));
  assert.ok(all('tool', 'Grep "findReusableBrief" in src/main').every((s) => s.includes('“findReusableBrief”')));
  assert.ok(all('tool', 'Grep "\\bjudge\\b.*verdict"').every((s) => s.includes('“judge verdict”')));
  assert.match(narrate('tool', '$ git log --oneline -40', 0), /last 40 changes/);
  assert.match(narrate('tool', 'Read build/icon.png', 0), /picture/);
});

test('the wording varies from one line to the next', () => {
  assert.ok(new Set(all('tool', 'Read src/main/pipeline.ts')).size >= 4);
});

test('a refused command is said without the command; other errors stay word for word', () => {
  const said = narrate('error', 'Refused: $ git branch -D main (it deletes a branch)', 0);
  assert.ok(!said.includes('git'));
  assert.match(said, /Nothing in your project was touched/);
  assert.equal(narrate('error', 'the API returned an error: Invalid API key', 0), 'the API returned an error: Invalid API key');
});

test('what the app says itself stays as it is', () => {
  assert.equal(narrate('done', 'The brief is ready. Check it, then continue.', 3), 'The brief is ready. Check it, then continue.');
  assert.equal(narrate('info', 'Bringing back 2 ideas set aside in earlier runs; the project has changed since.', 1), 'Bringing back 2 ideas set aside in earlier runs; the project has changed since.');
  assert.equal(narrate('info', 'Claude Code · claude-opus-5-5', 0), 'Thinking cap on: Claude Code, claude-opus-5-5');
});
