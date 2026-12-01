// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The language of the app itself (2026-11-18). Every piece of text the window writes is a message in a catalog:
// `i18n/en.ts` is the source, and each other language is a JSON file with the same keys (`i18n/<tag>.json`). The
// type `Catalog` makes the compiler refuse a language that lacks a message, and `test/i18n.test.ts` checks what the
// compiler cannot (placeholders, plural forms, markup). Pure: no DOM here, so the narrator and the tests can use it.
//
// What stays English whatever the language: what a model wrote (a brief, cards, a design; "Result in" translates
// those per run), what the main process says (errors, the pipeline's own Activity lines, the reason a design counts
// as built), model names and notes, and the starters, which are prompt files.

import type { UiLanguage } from '../main/types';
import { en } from './i18n/en';
import { pluralForms } from './i18n/forms';
import de from './i18n/de.json';
import el from './i18n/el.json';
import es from './i18n/es.json';
import fr from './i18n/fr.json';
import it from './i18n/it.json';
import ja from './i18n/ja.json';
import ko from './i18n/ko.json';
import nl from './i18n/nl.json';
import pl from './i18n/pl.json';
import ptBR from './i18n/pt-BR.json';
import ptPT from './i18n/pt-PT.json';
import ro from './i18n/ro.json';
import ru from './i18n/ru.json';
import sq from './i18n/sq.json';
import tr from './i18n/tr.json';
import uk from './i18n/uk.json';
import zhCN from './i18n/zh-CN.json';

export type MsgKey = keyof typeof en;
export type Catalog = Record<MsgKey, string>;
export type Vars = Record<string, string | number>;

export const CATALOGS: Record<UiLanguage, Catalog> = { en, it, es, fr, de, 'pt-BR': ptBR, 'pt-PT': ptPT, sq, nl, pl, ro, tr, el, ru, uk, ja, ko, 'zh-CN': zhCN };

let lang: UiLanguage = 'en';
let catalog: Catalog = en;
let plurals = new Intl.PluralRules('en');

export function setUiLanguage(l: UiLanguage): void {
  lang = CATALOGS[l] ? l : 'en';
  catalog = CATALOGS[lang];
  plurals = new Intl.PluralRules(lang);
}

/** The language in use, as a BCP 47 tag: also what dates are written in. */
export const uiLanguage = (): UiLanguage => lang;

/** `{name}` in a message is replaced by `vars.name`; a placeholder nothing was given for stays as written. */
function fill(text: string, vars?: Vars): string {
  return vars ? text.replace(/\{([\w/]+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole)) : text;
}

/**
 * A message in the app's language. A key that ends in `Html` holds markup (`<b>`, `<code>`, `<br>`) and goes into
 * innerHTML as it is, with whatever is filled in escaped by the caller; any other message is plain text, to be
 * escaped like all text.
 */
export function t(key: MsgKey, vars?: Vars): string {
  return fill(catalog[key] ?? en[key], vars);
}


/** A counted message: the form the language uses for `n` (Polish and Russian have four), with `{n}` filled in. */
export function tn(key: MsgKey, n: number, vars?: Vars): string {
  const text = catalog[key] ?? en[key];
  const forms = pluralForms(text);
  return fill(forms ? (forms[plurals.select(n)] ?? forms.other) : text, { n, ...vars });
}

/**
 * A list as the language writes it. Chromium ships list formats for the larger languages only: where it has none
 * (Albanian, 2026-11-18) the format answered in English, "a, b or c", so the joint comes from the catalog instead.
 */
function list(items: string[], type: 'conjunction' | 'disjunction'): string {
  if (Intl.ListFormat.supportedLocalesOf([lang]).length) return new Intl.ListFormat(lang, { style: 'long', type }).format(items);
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${t(type === 'conjunction' ? 'common.and' : 'common.or')} ${items[items.length - 1]}`;
}

/** "a, b and c" as the language writes it. */
export const listAnd = (items: string[]): string => list(items, 'conjunction');

/** "a, b or c" as the language writes it. */
export const listOr = (items: string[]): string => list(items, 'disjunction');

/** A title or a seed in the language's own quotation marks. */
export const quoted = (text: string): string => t('common.quoted', { text });
