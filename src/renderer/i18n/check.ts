// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// What must hold for a translated catalog beyond having every key (which the compiler checks): the same
// placeholders, the plural forms its language needs, and markup only where the English has it. Used by
// test/i18n.test.ts and by `node scripts/i18n.mjs check <tag>`, which a translator runs on one file.

import { pluralForms } from './forms';

const placeholders = (text: string): string[] => [...new Set(text.match(/\{[\w/]+\}/g) ?? [])].sort();
const tags = (text: string): string[] => (text.match(/<[^>]*>/g) ?? []).sort();
const ALLOWED_TAGS = new Set(['<b>', '</b>', '<code>', '</code>', '<br>']);

/** The plural forms a language must spell out. Where "many" only means millions (Italian, French), "other" covers it. */
export function neededForms(tag: string): string[] {
  const all = new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
  return all.filter((c) => c !== 'many' || all.includes('few'));
}

/** Everything wrong with one language's catalog, as lines to read; empty when it is sound. */
export function checkCatalog(tag: string, en: Record<string, string>, cat: Record<string, string>): string[] {
  const out: string[] = [];
  for (const key of Object.keys(en)) if (!(key in cat)) out.push(`${key}: missing`);
  for (const key of Object.keys(cat)) if (!(key in en)) out.push(`${key}: not a key of the English catalog`);
  const needed = neededForms(tag);
  for (const [key, source] of Object.entries(en)) {
    const text = cat[key];
    if (typeof text !== 'string') {
      if (key in cat) out.push(`${key}: not a string`);
      continue;
    }
    if (!text.trim()) out.push(`${key}: empty`);
    const html = key.endsWith('Html');
    if (!html && text.includes('<')) out.push(`${key}: holds "<", which only a key ending in Html may`);
    if (html) {
      if (text.includes('&')) out.push(`${key}: holds "&", which would be read as markup`);
      for (const t of tags(text)) if (!ALLOWED_TAGS.has(t)) out.push(`${key}: the tag ${t} is not one of <b>, <code>, <br>`);
    }
    const sourceForms = pluralForms(source);
    const forms = pluralForms(text);
    if (sourceForms && !forms) {
      out.push(`${key}: a counted message, write it as "one: … | other: …" with the forms of the language (${needed.join(', ')})`);
      continue;
    }
    if (!sourceForms && forms) {
      out.push(`${key}: written as a counted message, but the English is not one`);
      continue;
    }
    if (sourceForms && forms) {
      for (const f of needed) if (!(f in forms)) out.push(`${key}: the form "${f}" is missing (this language needs ${needed.join(', ')})`);
      const all = placeholders(sourceForms.other);
      const must = all.filter((p) => p !== '{n}');
      for (const [name, form] of Object.entries(forms)) {
        const has = placeholders(form);
        for (const p of must) if (!has.includes(p)) out.push(`${key}: the form "${name}" lost ${p}`);
        for (const p of has) if (!all.includes(p) && p !== '{n}') out.push(`${key}: the form "${name}" has ${p}, which the English does not`);
        if (html && tags(form).join() !== tags(sourceForms.other).join()) out.push(`${key}: the form "${name}" does not have the same tags as the English`);
      }
      continue;
    }
    const a = placeholders(source);
    const b = placeholders(text);
    if (a.join() !== b.join()) out.push(`${key}: placeholders differ, English has ${a.join(' ') || 'none'} and this has ${b.join(' ') || 'none'}`);
    if (text.includes('{link}') && text.indexOf('{link}') > text.indexOf('{/link}')) out.push(`${key}: {/link} comes before {link}`);
    if (html && tags(text).join() !== tags(source).join()) out.push(`${key}: tags differ, English has ${tags(source).join(' ') || 'none'} and this has ${tags(text).join(' ') || 'none'}`);
  }
  return out;
}
