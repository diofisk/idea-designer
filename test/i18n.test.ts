// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LANGUAGES, LANGUAGE_LABEL, matchUiLanguage, promptLanguage, UI_LANGUAGES, UI_LANGUAGE_LABEL } from '../src/main/types';
import { CATALOGS, listOr, setUiLanguage, t, tn, type MsgKey } from '../src/renderer/i18n';
import { checkCatalog, neededForms } from '../src/renderer/i18n/check';
import { en } from '../src/renderer/i18n/en';
import { narrate } from '../src/renderer/narrate';

const keys = Object.keys(en) as MsgKey[];

test('the English catalog is sound: markup only in Html keys, counted messages well formed', () => {
  assert.deepEqual(checkCatalog('en', en, en), []);
});

test('every language of the app has a sound catalog: same keys, same placeholders, its own plural forms', () => {
  for (const tag of UI_LANGUAGES) {
    assert.ok(CATALOGS[tag], `no catalog for ${tag}`);
    assert.deepEqual(checkCatalog(tag, en, CATALOGS[tag]), [], `${tag}.json`);
  }
});

test('every language is translated, not a copy of the English', () => {
  for (const tag of UI_LANGUAGES) {
    if (tag === 'en') continue;
    const same = keys.filter((k) => CATALOGS[tag][k] === en[k]);
    // Names, file endings and a few short technical words are the same in any language.
    assert.ok(same.length < keys.length * 0.08, `${tag}: ${same.length} of ${keys.length} messages are still the English ones, such as ${same.slice(0, 5).join(', ')}`);
  }
});

test('every message the page markup names exists', () => {
  const html = readFileSync('src/renderer/index.html', 'utf8');
  const named = [...html.matchAll(/data-i18n(?:-title|-placeholder|-aria-label)?="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(named.length > 60, 'the page names its messages');
  for (const key of named) assert.ok(key in en, `index.html names ${key}, which is not in the English catalog`);
  // And nothing readable is written straight into the markup, where no language would reach it.
  const text = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/Idea Designer|codex|opencode|sk-ant-…|[‹›\d]/g, ' ');
  assert.equal(text.replace(/\s+/g, ' ').trim(), '', 'index.html has text of its own');
});

test('a counted message takes the form its language uses', () => {
  setUiLanguage('en');
  assert.equal(tn('projects.ideas', 1), '1 idea');
  assert.equal(tn('projects.ideas', 4), '4 ideas');
  assert.equal(t('projects.designed', { n: 3 }), '3 designed');
  assert.equal(listOr(['a', 'b', 'c']), 'a, b, or c');
  // Polish and Russian count in four forms; Japanese in one.
  assert.deepEqual(neededForms('pl').sort(), ['few', 'many', 'one', 'other']);
  assert.deepEqual(neededForms('ja'), ['other']);
  assert.deepEqual(neededForms('it').sort(), ['one', 'other']);
  for (const tag of UI_LANGUAGES) {
    setUiLanguage(tag);
    for (const n of [0, 1, 2, 5, 12, 21, 22, 101]) {
      const said = tn('projects.ideas', n);
      assert.ok(said.includes(String(n)) && !said.includes('{') && !said.includes('|'), `${tag} ${n}: ${said}`);
    }
  }
  setUiLanguage('en');
});

test('the narrator speaks every language without leaving a placeholder behind', () => {
  const lines = ['Read src/main/pipeline.ts', 'Read src/main/main.ts', 'Read build/icon.png', 'Glob **/*.md', 'Grep "judge"', '$ git log --oneline -40', '$ ls -la', 'TodoWrite'];
  for (const tag of UI_LANGUAGES) {
    setUiLanguage(tag);
    for (const line of lines) {
      for (let n = 0; n < 5; n++) {
        const said = narrate('tool', line, n);
        assert.ok(said.length > 3 && !/[{}]/.test(said) && !/[\\/]/.test(said), `${tag}: ${line} -> ${said}`);
      }
    }
    assert.ok(narrate('tool', 'Read src/main/pipeline.ts', 0).includes('pipeline'), `${tag} names the file`);
  }
  setUiLanguage('en');
});

test('the app language follows the system language where it has one', () => {
  assert.equal(matchUiLanguage('it-IT'), 'it');
  assert.equal(matchUiLanguage('sq'), 'sq');
  assert.equal(matchUiLanguage('pt'), 'pt-BR');
  assert.equal(matchUiLanguage('pt-PT'), 'pt-PT');
  assert.equal(matchUiLanguage('pt_BR'), 'pt-BR');
  assert.equal(matchUiLanguage('zh-CN'), 'zh-CN');
  assert.equal(matchUiLanguage('zh-Hans-SG'), 'zh-CN');
  assert.equal(matchUiLanguage('zh-TW'), 'en');
  assert.equal(matchUiLanguage('sv-SE'), 'en');
  assert.equal(matchUiLanguage(undefined), 'en');
  for (const tag of UI_LANGUAGES) {
    assert.ok(UI_LANGUAGE_LABEL[tag], tag);
    // Each tag is one the platform knows, since dates and plurals are written with it.
    assert.equal(Intl.PluralRules.supportedLocalesOf([tag]).length, 1, tag);
  }
});

test('result languages keep the names saved runs carry, each with a label', () => {
  for (const old of ['English', 'Italian', 'Spanish', 'French', 'German', 'Portuguese'] as const) assert.ok(LANGUAGES.includes(old), old);
  for (const l of LANGUAGES) assert.ok(LANGUAGE_LABEL[l], l);
  assert.equal(new Set(Object.values(LANGUAGE_LABEL)).size, LANGUAGES.length, 'no two languages share a label');
  assert.equal(promptLanguage('Portuguese'), 'Brazilian Portuguese');
  assert.equal(promptLanguage('Albanian'), 'Albanian');
});
