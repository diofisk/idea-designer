---
paths:
  - "LICENSE"
  - "NOTICE"
  - "README.md"
  - "scripts/build.mjs"
  - "package.json"
  - ".github/**"
---

# Free and open source

- Idea Designer is free and its source is public. The author wanted anyone who builds on it to keep their version open too.
- The licence is the GNU AGPL, version 3 or later (`LICENSE`, fetched from gnu.org; `NOTICE` says who and which licence). Chosen over the GPL because the likeliest way to take this app closed is to run its pipeline and prompts behind a website, which the GPL allows and the AGPL does not. The copyleft covers people who build on the app or pass it on, not what people make with it: no open-source licence can put conditions on that, and `NOTICE` says plainly that the briefs, cards, designs and handoffs a run writes belong to the person. Written without a lawyer.
- `NOTICE` carries an additional permission (AGPL section 7) to combine the app with the Claude Agent SDK and the Claude Code binary it brings: those are Anthropic's, under Anthropic's terms and not a free licence, and without the permission a fork that ships them could be said to break the AGPL. Codex and OpenCode are separate programs the app starts, so they need none.
- The prompts travel inside `main.js` (`__PROMPTS__`, plain text), because the packed app has no other way to find them; to change a prompt, edit `prompts/` and build, or run the CLI with `--prompts <dir>`.
- Hardening: the app is packed in `app.asar` with Electron's fuses set, has no menu or Developer Tools when installed, and refuses to start with a debugging port, so another program on the computer cannot drive an app that holds the person's API keys. Release bundles are minified with no source maps (size); each opens with a line naming the licence and the repository, and `THIRD-PARTY-NOTICES.txt` lists what they contain.
- Where the licence shows: `LICENSE` and `NOTICE` at the root, one line at the top of every source file (keep it on new files), `package.json` (`"license": "AGPL-3.0-or-later"`), the banner of every shipped bundle (`NOTICE` in `scripts/build.mjs`), `dist/LICENSE.txt` (NOTICE, then the AGPL), and the foot of Settings: "Free and open source · AGPL-3.0 · © 2026 Dionis Kolaj" with three links, License, Source code (`SOURCE_URL` in `main.ts`, the only place the repository's address is in the app) and Open-source licenses. The installer shows no licence page: the AGPL asks for no acceptance to use a program.
- The website is published by the author with `npx wrangler pages deploy website --project-name idea-designer` (Cloudflare Pages, domain ideadesigner.app). After changing `scripts/website-text.mjs` or `scripts/website-pages.mjs`, run `node scripts/website-pages.mjs` first.
- Coffee: the one tip link is Ko-fi (https://ko-fi.com/diofisk): the Sponsor button on the repository (`.github/FUNDING.yml`), the Ko-fi buttons in the README, the coffee button on the website (`COFFEE` in `website/scripts/main.js`; hidden while empty). On the website it is a plain link, never Ko-fi's button or tip widget: those load Ko-fi's script and set cookies, which the site's headers (`_headers`) block and its privacy page ("no cookies, no analytics, no tracking") rules out. Reddit shows only Markdown, so there it is a plain link too.
- The repository is public (2026-12-01) and its history starts with a single commit of that day. Nothing in a tracked file or a commit may hold the author's personal data beyond their name (no postal address, no personal email: commits use GitHub's no-reply address, set in this repository's `git config user.email`), and nothing about the app's past plans: what the repository shows is the free, open-source app. `marketing/` (ads and launch posts) and the `ad-designer` agent are the author's, kept on their computer and ignored by git.
- `main` is protected by a ruleset ("Protect main", Settings → Rules): no force-push, no deletion. Normal pushes go through. A history rewrite needs the ruleset switched off first and back on after.
- Issues are for bugs (`.github/ISSUE_TEMPLATE/bug_report.yml`, blank issues off); ideas, questions and runs to show go to Discussions (`config.yml`).
