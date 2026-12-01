// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handoffKindOf } from '../src/main/handoffKind';
import { extractJson, validateShape } from '../src/main/json';
import { slugify } from '../src/main/runs';
import { CANDIDATES_SCHEMA, verdictSchema } from '../src/main/schemas';

test('extractJson finds a bare, fenced or prose-wrapped object', () => {
  assert.deepEqual(extractJson('{"a":1}'), { a: 1 });
  assert.deepEqual(extractJson('Here it is:\n```json\n{"a":{"b":"}"}}\n```\nDone.'), { a: { b: '}' } });
  assert.deepEqual(extractJson('Sure. {"a":[1,2]} Hope that helps.'), { a: [1, 2] });
  assert.equal(extractJson('no json here'), undefined);
  assert.equal(extractJson('[1,2,3]'), undefined);
});

test('validateShape names the first missing or mistyped field', () => {
  assert.equal(validateShape({ candidates: [] }, CANDIDATES_SCHEMA), null);
  assert.equal(validateShape({}, CANDIDATES_SCHEMA), '$.candidates is missing');
  assert.equal(validateShape({ candidates: [{ id: 'c1' }] }, CANDIDATES_SCHEMA), '$.candidates[0].title is missing');
  assert.equal(validateShape({ winners: 'x', rejected: [] }, verdictSchema()), '$.winners must be an array');
  assert.match(validateShape({ winners: [], rejected: [] }, verdictSchema(true)) ?? '', /seed_conditions is missing/);
});

test('slugify keeps letters and digits, joins with dashes, and never returns empty', () => {
  assert.equal(slugify('Wounds slow you down!'), 'wounds-slow-you-down');
  assert.equal(slugify('  --Già fatto--  '), 'gi-fatto');
  assert.equal(slugify('???'), 'idea');
  assert.equal(slugify('x'.repeat(80)).length, 60);
});

test('handoffKindOf reads the Kind line whatever its format', () => {
  const brief = (line: string) => `## Kind\n${line}\n\n## Identity\nA thing.`;
  assert.deepEqual(handoffKindOf(brief('Software: a package.json with a build script.')), { kind: 'code', label: 'Software' });
  assert.deepEqual(handoffKindOf(brief('**Tabletop game** - a rulebook, no software.')), { kind: 'play', label: 'Tabletop game' });
  assert.deepEqual(handoffKindOf(brief('A gamebook with 400 numbered sections')), { kind: 'play', label: 'Gamebook' });
  assert.deepEqual(handoffKindOf(brief('Business (a plan and price sheets)')), { kind: 'plan', label: 'Business' });
  assert.deepEqual(handoffKindOf(brief('research notes and data')), { kind: 'protocol', label: 'Research' });
  assert.deepEqual(handoffKindOf(brief('Teaching: a course')), { kind: 'revision', label: 'Teaching' });
  assert.deepEqual(handoffKindOf(brief('mixed')), { kind: 'code' });
  assert.deepEqual(handoffKindOf('No heading at all'), { kind: 'code' });
  assert.deepEqual(handoffKindOf(undefined), { kind: 'code' });
});
