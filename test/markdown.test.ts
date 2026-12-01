// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markdownToHtml } from '../src/renderer/markdown';

test('ordinary markdown still renders', () => {
  const html = markdownToHtml('# Title\n\nSome **bold** text and `code`.\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |');
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<li>one<\/li>/);
  assert.match(html, /<table>/);
});

test('raw HTML is shown as text, block and inline', () => {
  const html = markdownToHtml('<button class="btn-save" style="position:fixed;inset:0">Save</button>\n\n<style>#btn-cancel{display:none}</style>\n\nInline <span id="x">here</span>.');
  assert.doesNotMatch(html, /<button|<style|<span/);
  assert.match(html, /&lt;button class=&quot;btn-save&quot;/);
  assert.match(html, /&lt;style&gt;/);
  assert.match(html, /&lt;span id=&quot;x&quot;&gt;here&lt;\/span&gt;/);
});

test('angle-bracket placeholders survive as text', () => {
  const html = markdownToHtml('Saved to docs/ideas/<date>-<slug>.design.md');
  assert.match(html, /docs\/ideas\/&lt;date&gt;-&lt;slug&gt;\.design\.md/);
});

test('a line break tag passes through', () => {
  assert.match(markdownToHtml('| a |\n|---|\n| one<br>two |'), /one<br>two/);
  assert.match(markdownToHtml('one<br/>two'), /one<br>two/);
});

test('an image becomes its alt text and loads nothing', () => {
  const html = markdownToHtml('![a badge](//ci.example.net/badge/x.png)');
  assert.doesNotMatch(html, /<img|ci\.example\.net/);
  assert.match(html, /a badge/);
});

test('links and autolinks stay links', () => {
  assert.match(markdownToHtml('See https://example.com/docs now.'), /<a href="https:\/\/example\.com\/docs">/);
  assert.match(markdownToHtml('[the docs](https://example.com)'), /<a href="https:\/\/example\.com">the docs<\/a>/);
});

test('a task list shows its boxes as characters', () => {
  const html = markdownToHtml('- [ ] todo\n- [x] done');
  assert.doesNotMatch(html, /<input/);
  assert.match(html, /☐ /);
  assert.match(html, /☑ /);
});

test('HTML written inside a raw code pair is escaped too', () => {
  const html = markdownToHtml('<code><button id="btn-brief-continue">x</button></code>');
  assert.doesNotMatch(html, /<button/);
});
