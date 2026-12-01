// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Markdown for text the app did not write: briefs, designs, handoffs and live streams all come from a model that read
// a project the person may not control. Raw HTML in that text is shown as text, never built: a `<button class="btn-save">`
// would otherwise become a working app control, a `<style>` could hide Stop, and a placeholder like `<date>` would
// vanish. This file is the marked half and has no DOM, so the tests can run it; app.ts passes the result through
// DOMPurify with PURIFY_CONFIG, which stays the real guard.
import { Marked } from 'marked';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

const safe = new Marked({
  renderer: {
    // Block and inline raw HTML. A line break is the one tag models use for layout (inside table cells).
    html({ text }) {
      return /^<br\s*\/?>\s*$/i.test(text) ? '<br>' : escapeHtml(text);
    },
    // No image is ever loaded from model output: a `//host/share/x.png` source would reach out over the network.
    image({ text }) {
      return escapeHtml(text);
    },
    // A task-list box as a character: form controls are stripped by the sanitiser.
    checkbox({ checked }) {
      return checked ? '☑ ' : '☐ ';
    },
  },
});

/** Markdown to HTML with every piece of raw HTML escaped. Sanitise the result before it reaches the page. */
export function markdownToHtml(s: string): string {
  return safe.parse(s, { async: false }) as string;
}

/**
 * What the sanitiser removes on top of its defaults: anything that could act as an app control, restyle the window or
 * fetch something, and the attributes the app binds its own buttons by. Rendered markdown needs none of them.
 */
export const PURIFY_CONFIG = {
  FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'option', 'img', 'picture', 'source', 'video', 'audio', 'iframe', 'svg', 'math'],
  FORBID_ATTR: ['style', 'class', 'id', 'name', 'srcset', 'background'],
  ALLOW_DATA_ATTR: false,
};
