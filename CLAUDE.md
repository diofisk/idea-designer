# Idea Designer

Free and open-source (GNU AGPL v3 or later) Electron desktop app (Windows) that turns a seed idea plus a target project into a design that fits that project. The brain is the Claude Agent SDK, which bundles the native `claude.exe`; each pipeline step is one `query()` call with the target project as `cwd`.

This file holds only what every session needs. The mechanisms, the dates and the reasons behind each decision live in `.claude/rules/`, one file per area (split out on 2026-11-10: this file had grown to 37 KB, loaded into every session and every subagent). A rule file loads by itself when a file it names is read. Before changing an area, read its file from the table below; record a new decision there, not here.

## Commands

- `npm start` builds and launches; `npm run dev` also opens DevTools and logs to the terminal. One instance per profile: while the exe is open, `npm start` prints "Idea Designer is already open" and exits 1.
- `npm run typecheck` (`tsc --noEmit`; TypeScript only checks, esbuild bundles in `scripts/build.mjs`; an unused local, parameter or import is an error) and `npm test` (`npm test -- outcomes` runs the test files whose name contains that word). Run both after every change.
- Do not run `npm run dist` by hand, and never in the background. A Stop hook (`scripts/auto-release.mjs`) rebuilds `release/` and the root `Idea Designer.exe` after any reply that changed sources (about 3 to 5 minutes); if it reports the app is open, ask the author to close it.
- `node dist/cli/run.js --project <folder|github url> --idea "..."` runs the pipeline headless with the prompts in `prompts/`.
- `electron . --screenshot=<png>` (with `--open-run=<run id>`, `--open-project=<name>`, `--scroll=<pixels>`, `--open-setup=1`, `--demo-reading=1`, `--size=<width>x<height>`, `--ui-language=<tag>`) checks the window beside the open app and logs what rendered to `%APPDATA%\Idea Designer\idea-designer.log`; `electron . --auto --project=... --idea=... --shots=<dir>` runs the whole pipeline. See `build.md`.

## Where things are

| Area | Code | Read first |
|---|---|---|
| The steps (explore, focus, diverge, judge, expand, handoff, translate), effort, brief checkpoint | `src/main/pipeline.ts`, `schemas.ts`, `json.ts`, `src/cli/run.ts` | `.claude/rules/pipeline.md` |
| Engines (Claude, Codex, OpenCode), read-only tools, model lists | `src/main/backends/`, `gitEnv.ts`, `snapshot.ts` | `.claude/rules/engines.md` |
| What a good idea is: rubric, cards, judging, Hold to the seed | `prompts/rubric.md`, `diverge.md`, `judge.md`, `hold.md` | `.claude/rules/ideas.md` |
| Explore, the brief, the kind of project, the author's note | `prompts/explore.md`, `src/main/contextFile.ts` | `.claude/rules/explore.md` |
| Handoff by kind (Claude Code prompt, playtest packet, revision brief, plan, protocol) | `src/main/handoffKind.ts`, `prompts/handoff*.md`, `expand.md` | `.claude/rules/handoff.md` |
| Run records: resume, brief reuse, spend, earlier winners, returning ideas | `src/main/runs.ts`, `stats.ts` | `.claude/rules/runs.md` |
| What came of earlier designs (Built, Probably built, Started…) | `src/main/outcomes.ts` | `.claude/rules/outcomes.md` |
| Designing the other cards and set-aside ideas on a finished run | `Pipeline.designAnother()`, `cardFor()` in `types.ts` | `.claude/rules/more-designs.md` |
| PDFs: splitting, the reading pass, the cache | `src/main/documents.ts`, `prompts/read_pdf.md` | `.claude/rules/pdfs.md` |
| Result language and translation models | `prompts/translate*.md`, `backends/catalog.ts` | `.claude/rules/language.md` |
| The language of the app: message catalogs, eighteen languages, the pickers | `src/renderer/i18n.ts`, `i18n/en.ts`, `i18n/<tag>.json`, `language.ts`, `scripts/i18n.mjs` | `.claude/rules/i18n.md` |
| Prompt files, how the app loads them, starters | `src/main/prompts.ts`, `prompts/starters.md` | `.claude/rules/prompts.md` |
| Free and open source: the AGPL, the notice, where the licence shows, the hardening, coffee, what stays out of the repository | `LICENSE`, `NOTICE`, `README.md`, `scripts/build.mjs`, `package.json` | `.claude/rules/open-source.md` |
| The product website (static, Cloudflare Pages): the scroll story, free and open source, the legal pages | `website/` (made by `scripts/website-pages.mjs` from `scripts/website-text.mjs`, English and Italian; links and contact in `website/scripts/main.js`) | `.claude/rules/open-source.md` |
| First-run setup wizard: which CLI to install, the vendors' install and sign-in commands | `src/main/setup.ts`, `src/renderer/setupWizard.ts` | `.claude/rules/setup.md` |
| Projects: Home's list, a project's page, its note, one reading per project, the reading card, Read again | `src/main/projects.ts`, `src/renderer/projectsView.ts`, `home.ts`, `readingCard.ts`, `prompts/focus.md` | `.claude/rules/projects.md` |
| Window, IPC, startup, settings, atomic writes | `src/main/main.ts`, `settings.ts`, `fsx.ts` | `.claude/rules/main.md` |
| The window's UI, markdown rendering, theme | `src/renderer/` (entry `app.ts`), `src/preload/` | `.claude/rules/renderer.md` |
| Build, release hook, tests, self-check flags | `scripts/`, `test/`, `package.json` | `.claude/rules/build.md` |
| Ads and launch posts (on the author's computer only: `marketing/` and the `ad-designer` agent are outside git since 2026-12-01) | `marketing/reddit-launch.md`, `marketing/ads/kit/`, `marketing/launch-kit.md` | `marketing/ads/brief.md`; the `ad-designer` agent (`.claude/agents/ad-designer.md`) makes them |

`src/main/types.ts` holds the shared types; the renderer imports types from there. `pipeline.ts` is free of Electron so the CLI can reuse it. Tests import only modules free of Electron and of the Agent SDK (not `pipeline.ts`, the SDK backends, `settings.ts`, `main.ts`).

## Rules that always hold

- Never write into the target project. What a run produced goes, as files, to `Documents\Idea Designer\<project>\<date> <title>\` (`writeDocuments()` in `runs.ts`, the **Open documents** button); see `runs.md`.
- Read-only steps stay read-only on every engine. When a step is refused a command it normally writes, add the command to the table in `test/readonly.test.ts` and fix the rule; never loosen the hook to a prefix match.
- A step that starts costs money: never start or resume one automatically on launch, and never run a pipeline (app or CLI) as a check without the author's go-ahead.
- The app is free software under the GNU AGPL v3 or later and stays free: no licence check, key, trial or paid feature unless the author asks. Keep the licence line at the top of new source files (`open-source.md`).
- The repository is public: nothing private (keys, postal addresses, account ids) goes into a tracked file. `.secrets/` is the author's and stays out of git.
- Model ids live only in `src/main/backends/catalog.ts`. Default engine: Claude Code with `claude-opus-5-5`.
- Colours are tokens in `:root` of `styles.css`; none is hardcoded anywhere else.
- The explore prompt's software path keeps the original code-reading instructions verbatim; do not soften them.
- Every step works in English; a translation is display-only and never fails a run.
- Every piece of text the window shows is a message in `src/renderer/i18n/en.ts`, used through `t()` or `data-i18n`; none is written in the code or the markup. A new or changed message goes into every `i18n/<tag>.json` too (the compiler names the files that lack it; `node scripts/i18n.mjs check all` checks the rest).
- Runs saved by older versions must keep opening: a new field on a run record is optional, and the renderer tolerates its absence.
- A change a user would notice adds a line to `CHANGELOG.md` under "Coming in the next version", in plain words (`build.md`).
- Keep each fact in one place: the comment at the code says what it does, the rule file says why it was decided.
- Bash heredocs with prose apostrophes fail in this environment; write prose files with the Write tool. The same goes for a script passed inline (`node -e "…"` holding backticks or `${}`): bash expands them and the script runs half-applied, so write the script to a file first, or use Edit.
