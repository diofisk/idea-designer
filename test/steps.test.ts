// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_MODEL, PRICE_FACTOR, RECOMMENDED_STEP_MODEL, STATIC_MODELS, stepModelFor } from '../src/main/backends/catalog';
import { MAIN_MODEL, TUNED_STEPS } from '../src/main/types';

test('a step runs on the person’s choice, else the recommended model, else the main model', () => {
  const main = DEFAULT_MODEL.claude;
  assert.equal(stepModelFor('claude', 'handoff', undefined, main), 'claude-sonnet-5-5');
  assert.equal(stepModelFor('claude', 'focus', '', main), 'claude-sonnet-5-5');
  assert.equal(stepModelFor('claude', 'expand', undefined, main), main);
  assert.equal(stepModelFor('claude', 'handoff', MAIN_MODEL, main), main);
  assert.equal(stepModelFor('claude', 'expand', 'claude-haiku-5-5', main), 'claude-haiku-5-5');
  // Codex: the cheaper tiers for the narrow steps, the main model for reading, imagining and designing.
  assert.equal(stepModelFor('codex', 'focus', undefined, 'gpt-6.1-sol'), 'gpt-6-luna');
  assert.equal(stepModelFor('codex', 'handoff', undefined, 'gpt-6.1-sol'), 'gpt-6.1-terra');
  for (const step of ['explore', 'diverge', 'expand'] as const) assert.equal(stepModelFor('codex', step, undefined, 'gpt-6.1-sol'), 'gpt-6.1-sol');
  // OpenCode's house models are free: every step there uses the main model.
  for (const step of TUNED_STEPS) assert.equal(stepModelFor('opencode', step, undefined, 'opencode/big-pickle'), 'opencode/big-pickle');
});

test('every recommended model is in the engine’s list and has a price for the estimates', () => {
  for (const [backend, steps] of Object.entries(RECOMMENDED_STEP_MODEL) as [keyof typeof STATIC_MODELS, Record<string, string>][]) {
    for (const id of Object.values(steps)) {
      assert.ok(STATIC_MODELS[backend].some((m) => m.id === id), `${id} is listed for ${backend}`);
      if (backend === 'claude') assert.ok(PRICE_FACTOR[id] !== undefined, `${id} has a price factor`);
    }
  }
  assert.equal(PRICE_FACTOR[DEFAULT_MODEL.claude], 1);
});
