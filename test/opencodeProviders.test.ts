// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { opencodeProviders, parseProviders, providerEnv } from '../src/main/backends/opencodeProviders';

test('the providers come from models.dev data: popular first, only those with a key variable, odd entries dropped', () => {
  const list = parseProviders({
    zeta: { name: 'Zeta AI', env: ['ZETA_API_KEY'] },
    openrouter: { name: 'OpenRouter', env: ['OPENROUTER_API_KEY'] },
    anthropic: { name: 'Anthropic', env: ['ANTHROPIC_API_KEY'] },
    local: { name: 'Local', env: [] },
    '../evil': { name: 'x', env: ['X_KEY'] },
    weird: { name: 'Weird', env: ['not a name', 'GOOD_KEY'] },
  });
  assert.deepEqual(list.map((p) => p.id), ['anthropic', 'openrouter', 'weird', 'zeta']);
  assert.deepEqual(list.find((p) => p.id === 'weird')?.env, ['GOOD_KEY']);
});

test('a saved key reaches OpenCode under every variable its provider reads, and only for providers it knows', () => {
  const providers = [{ id: 'google', name: 'Google', env: ['GOOGLE_API_KEY', 'GEMINI_API_KEY'] }];
  assert.deepEqual(providerEnv(providers, { google: 'g-key', unknown: 'u-key' }), { GOOGLE_API_KEY: 'g-key', GEMINI_API_KEY: 'g-key' });
});

test('without OpenCode\'s cache the common providers stand in', async () => {
  const list = await opencodeProviders('Z:/nowhere/models.json');
  assert.ok(list.some((p) => p.id === 'openrouter' && p.env.includes('OPENROUTER_API_KEY')));
});
