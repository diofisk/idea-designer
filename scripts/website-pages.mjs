// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Builds the website's pages in English (website/) and Italian (website/it/) from scripts/website-text.mjs: the home
// page, and the licence (a plain summary that links the full text in the repository), privacy, legal notice and
// contact pages. It reads nothing else. Run after changing either file:   node scripts/website-pages.mjs
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL, LINKS, TEXT } from './website-text.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'website');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
const LANGS = ['en', 'it'];
const dirOf = (lang) => (lang === 'en' ? '' : `${lang}/`);
/** From a page in `lang` to the site's root, for the shared assets. */
const up = (lang) => (lang === 'en' ? '' : '../');

// The one script written into the page itself; the security headers allow it by its hash, and nothing else inline.
const INLINE_SCRIPT = "document.documentElement.classList.add('js')";

const SEED = `<svg class="seed" viewBox="0 0 48 48" aria-hidden="true"><path class="s-stem" d="M24 23 V15"/><path class="s-leaf" d="M0 0 C0 -6 5 -9 11 -9 C11 -3 7 0 0 0 Z" transform="translate(24 18)"/><path class="s-body" d="M24 46 C13.5 46 8 40 8 33 C8 26.5 14 22 24 22 C34 22 40 26.5 40 33 C40 40 34.5 46 24 46 Z"/><circle class="s-eye" cx="19" cy="33.5" r="2.1"/><circle class="s-eye" cx="29" cy="33.5" r="2.1"/></svg>`;

// GitHub's mark (Octicons, MIT), drawn in the text's colour, on every link to the repository.
const GITHUB = `<svg class="gh" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>`;

// A cup, on the coffee button.
const CUP = `<svg class="cup" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c-.7.9-.7 1.8 0 2.7M12 3.5c-.7.9-.7 1.8 0 2.7"/></svg>`;

function head(lang, file, title, description) {
  const r = up(lang);
  const alt = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${up(lang)}${dirOf(l)}${file}">`).join('\n');
  return `<!DOCTYPE html>
<!-- © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later. Made by scripts/website-pages.mjs from scripts/website-text.mjs: edit those, not this. -->
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${attr(description)}">` : ''}
<meta name="theme-color" content="#0e1320">
<meta name="color-scheme" content="dark">
${alt}
<link rel="icon" href="${r}assets/icon.svg" type="image/svg+xml">
<link rel="preload" href="${r}assets/fonts/bricolage.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}style/main.css">
<script>${INLINE_SCRIPT}</script>
<script src="${r}scripts/main.js" defer></script>`;
}

function bar(lang, file, home) {
  const t = TEXT[lang];
  const other = lang === 'en' ? 'it' : 'en';
  const index = home ? '' : 'index.html';
  return `<header class="bar${home ? '' : ' scrolled'}" id="bar">
  <a class="brand" href="${home ? '#top' : 'index.html'}" aria-label="${attr(home ? t.home : t.legalHome)}">${SEED}<span>Idea Designer</span></a>
  <nav class="bar-nav">
    <a href="${index}#how">${t.navHow}</a>
    <a href="${index}#free">${t.navFree}</a>
    <a href="${index}#faq">${t.navFaq}</a>
    <a class="lang" href="${up(lang)}${dirOf(other)}${file}" hreflang="${other}" title="${attr(t.other.title)}">${t.other.label}</a>
    <a class="bar-gh" href="${LINKS.source}" rel="noopener" aria-label="GitHub">${GITHUB}<span>GitHub</span></a>
    ${home ? `<a class="bar-cta" href="${LINKS.download}" rel="noopener">${t.barCta}</a>` : ''}
  </nav>
</header>`;
}

function foot(lang) {
  const t = TEXT[lang];
  return `<footer class="foot">
  <div class="wrap foot-in">
    <p>${t.rights}</p>
    <nav><a href="licence.html">${t.foot.licence}</a><a href="privacy.html">${t.foot.privacy}</a><a href="legal.html">${t.foot.legal}</a><a href="contact.html">${t.foot.contact}</a><a class="foot-gh" href="${LINKS.source}" rel="noopener">${GITHUB}${t.foot.source}</a></nav>
    <p class="tm">${t.trademarks}</p>
  </div>
</footer>
</body>
</html>
`;
}

function home(lang) {
  const t = TEXT[lang];
  const layers = t.ghosts.map((g, i) => `      <div class="layer ${['t-paper', 't-blue', 't-ink'][i % 3]} wipe" data-i="${i + 1}"><span class="ghost">${g}</span></div>`).join('\n');
  const tones = ['paper', 'blue', 'ink', 'paper', 'blue', 'ink'];
  const grows = [1, 1, 2, 3, 3, 3];
  const ids = ['how', 'imagine', 'judge', 'design', 'handoff', 'remember'];
  const chapters = t.chapters
    .map(
      (c, i) => `        <article class="cap" id="${ids[i]}" data-i="${i + 1}" data-tone="${tones[i]}" data-grow="${grows[i]}">
          <div class="tag"><span>${c.tag}</span></div>
          <h2>${c.h}</h2>
          <p>${c.p}</p>
        </article>`,
    )
    .join('\n\n');
  return `${head(lang, 'index.html', t.title, t.description)}
<meta property="og:type" content="website">
<meta property="og:title" content="${attr(t.ogTitle)}">
<meta property="og:description" content="${attr(t.ogDesc)}">
</head>
<body>
<a class="skip" href="#story">${t.skip}</a>

${bar(lang, 'index.html', true)}

<main id="top">
  <!-- The story: one sticky backdrop whose colour wipes from chapter to chapter, the chapters on the left, the app's
       window on the right acting out each one, and the seed growing as the run does. -->
  <section class="story" id="story" aria-label="${attr(t.storyLabel)}">
    <div class="backdrop" aria-hidden="true">
      <div class="layer t-ink" data-i="0"></div>
${layers}
    </div>

    <div class="story-grid">
      <div class="chapters">
        <article class="cap hero" data-i="0" data-tone="ink" data-grow="0">
          <div class="hero-word">
            <h1 class="word"><span>${t.word}</span></h1>
            <p class="def"><i>${t.pos}</i> ${t.def}</p>
          </div>
          <p class="lead">${t.lead}</p>
          <div class="ctas">
            <a class="btn primary" href="${LINKS.download}" rel="noopener">${t.ctaDownload}</a>
            <a class="btn ghost-btn" href="${LINKS.source}" rel="noopener">${GITHUB}${t.ctaSource}</a>
          </div>
          <p class="small">${t.heroSmall}</p>
          <div class="cue" aria-hidden="true">${t.cue}</div>
        </article>

${chapters}
      </div>

      <!-- The app's window: drawn in code (scripts/main.js fills the screens), not a picture. -->
      <div class="window-col" aria-hidden="true">
        <div class="seed-big" id="seedBig"></div>
        <div class="appwin" id="appwin">
          <div class="appwin-bar"><i></i><i></i><i></i><span id="appwinTitle">Idea Designer</span></div>
          <div class="appwin-screen" id="screen"></div>
        </div>
      </div>
    </div>
  </section>

  <section class="band" aria-labelledby="whoTitle">
    <div class="wrap">
      <p class="label">${t.whoLabel}</p>
      <h2 id="whoTitle">${t.whoTitle}</h2>
      <ul class="who">
${t.who.map(([b, s]) => `        <li><b>${b}</b><span>${s}</span></li>`).join('\n')}
      </ul>
    </div>
  </section>

  <section class="band why" aria-labelledby="whyTitle">
    <div class="wrap">
      <p class="label">${t.whyLabel}</p>
      <h2 id="whyTitle">${t.whyTitle}</h2>
      <div class="why-grid">
${t.why.map(([b, p]) => `        <div><b>${b}</b><p>${p}</p></div>`).join('\n')}
      </div>
    </div>
  </section>

  <!-- Free and open source: what it is to use it, what it is to build on it, and (once main.js has a link for it)
       the coffee line, which stays hidden until then. -->
  <section class="outro" id="free" aria-labelledby="outroTitle">
    <div class="wrap">
      <p class="label">${t.freeLabel}</p>
      <h2 id="outroTitle">${t.outro}</h2>
      <div class="free-row">
        <div class="free-card main">
          <p class="label">${t.useLabel}</p>
          <p class="free-big">${t.useBig}</p>
          <p>${t.useText}</p>
          <a class="btn primary" href="${LINKS.download}" rel="noopener">${t.ctaDownload}</a>
        </div>
        <div class="free-card">
          <p class="label">${t.buildLabel}</p>
          <p class="free-big">${t.buildBig}</p>
          <p>${t.buildText}</p>
          <a class="btn ghost-btn" href="${LINKS.source}" rel="noopener">${GITHUB}${t.ctaSource}</a>
        </div>
      </div>
      <p class="small center">${t.freeNote}</p>
      <div class="coffee" data-coffee hidden>
        <p class="small center">${t.coffee}</p>
        <a class="btn ghost-btn" data-coffee-link>${CUP}${t.coffeeBtn}</a>
      </div>
      <ul class="facts">
${t.facts.map((f) => `        <li>${f}</li>`).join('\n')}
      </ul>
    </div>
  </section>

  <section class="band faq" id="faq" aria-labelledby="faqTitle">
    <div class="wrap narrow">
      <p class="label">${t.faqLabel}</p>
      <h2 id="faqTitle">${t.faqTitle}</h2>
${t.faq.map(([q, a]) => `      <details><summary>${q}</summary><p>${a}</p></details>`).join('\n')}
    </div>
  </section>
</main>

${foot(lang)}`;
}

function legal(lang, file, title, body) {
  const t = TEXT[lang];
  return `${head(lang, file, `${title} · Idea Designer`, '')}
</head>
<body>
${bar(lang, file, false)}
<main class="legal"><div class="wrap narrow">
<h1>${title}</h1>
<p class="updated">${t.updated}</p>
${body}
</div></main>
${foot(lang)}`;
}

for (const lang of LANGS) {
  const out = join(site, dirOf(lang));
  mkdirSync(out, { recursive: true });
  const l = LEGAL[lang];
  writeFileSync(join(out, 'index.html'), home(lang));
  writeFileSync(join(out, 'licence.html'), legal(lang, 'licence.html', l.licenceTitle, l.licence));
  writeFileSync(join(out, 'privacy.html'), legal(lang, 'privacy.html', l.privacyTitle, l.privacy));
  writeFileSync(join(out, 'contact.html'), legal(lang, 'contact.html', l.contactTitle, l.contact));
  writeFileSync(join(out, 'legal.html'), legal(lang, 'legal.html', l.legalTitle, l.legal.replaceAll('LICENSE_ROOT/', up(lang))));
}
// Security headers for every page (2026-11-19), read by Cloudflare Pages: only the site's own scripts and fonts, no
// framing by other sites, HTTPS always, no camera, microphone or location. Style attributes stay allowed: the drawn
// app screens in main.js use them.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'sha256-${createHash('sha256').update(INLINE_SCRIPT).digest('base64')}'`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');
writeFileSync(
  join(site, '_headers'),
  [
    '# Security headers for every page, read by Cloudflare Pages. Made by scripts/website-pages.mjs: edit that, not this.',
    '/*',
    `  Content-Security-Policy: ${csp}`,
    '  X-Frame-Options: DENY',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()',
    '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
    '',
  ].join('\n'),
);
console.log('wrote website/ and website/it/: index, licence, privacy, legal, contact, and _headers');
