// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The forms of a counted message. On its own so the catalog check can read them without loading every language.

const FORM = /^(zero|one|two|few|many|other):\s*([\s\S]*)$/;

/** The forms of a counted message, "one: {n} idea | other: {n} ideas"; null for a message that is not counted. */
export function pluralForms(text: string): Record<string, string> | null {
  const forms: Record<string, string> = {};
  for (const part of text.split(/\s\|\s/)) {
    const m = FORM.exec(part.trim());
    if (!m) return null;
    forms[m[1]] = m[2];
  }
  return forms.other === undefined ? null : forms;
}
