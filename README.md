# 🌱 Idea Designer

**Give it a project and a one-line idea. It reads the project first, then designs the idea so it fits.**

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
![Platform: Windows](https://img.shields.io/badge/platform-Windows-0078D6.svg)
![Price: free](https://img.shields.io/badge/price-free-2ea44f.svg)
![Runs on your own AI](https://img.shields.io/badge/runs%20on-Claude%20Code%20%C2%B7%20Codex%20%C2%B7%20OpenCode-8A2BE2.svg)

[![Buy me a coffee on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/diofisk)

Ask a chat for ideas about your project and you get ideas that would fit anyone's. The chat is not the problem: it has never seen your project. Idea Designer is a free, open-source Windows app that starts the other way round. Point it at a folder (or a GitHub address), type a one-line seed, and it reads what is there, imagines directions in two separate sessions, scores them against one rubric, and designs the one you pick in your project's own files and names, down to a prompt you can paste into your coding agent.

It works on any project that lives in a folder: software gets the deepest treatment, and writing, game design, business, research and teaching material work the same way.

![Three cards came back for an open-source roguelike, each with its score and the reason it won](.github/screenshot.png)

*One real run on Shattered Pixel Dungeon (open source, not this author's game), with the seed "ideas that could only exist in this project". A line from the design that came of it: "My dead Warrior taught my Rogue Iron Will."*

## ⬇️ Get it

- **Download the installer:** [Idea-Designer-Setup.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Setup.exe). This is the one most people want. Windows 10 or 11.
- **No install?** [Idea-Designer-Portable.exe](https://github.com/diofisk/idea-designer/releases/latest/download/Idea-Designer-Portable.exe) runs from wherever you put it.
- **Or run it from source:** see [Run from source](#-run-from-source) below.

> **"Windows protected your PC"?** The app isn't signed with a paid certificate yet, so Windows warns about it as it does for any new app from a small developer. Click **More info**, then **Run anyway**. The code it is built from is all here.

The app is free. It has no AI of its own: it drives **your own** Claude Code, Codex or OpenCode, under your account, and that account is the one that pays for what a run uses. OpenCode's house models (`opencode/*`) are free.

## ✨ What it does

| | Step | What happens |
|---|---|---|
| 🔍 | **Explore** | A read-only agent works out what kind of project it is, reads it (instruction files, manifests, structure, the code or material itself, git history) and writes a project brief you can check and correct. |
| 💡 | **Diverge** | Two sessions that never see each other imagine candidate directions, each the seed reinterpreted through what the project already is. |
| ⚖️ | **Judge** | A critic scores every candidate against the rubric and keeps three, each with the reason it won. The rest are kept with the reason they lost. |
| 📐 | **Expand** | You pick one; the agent reopens the files it leans on and writes the full design. |
| 📦 | **Handoff** | What you take next, matched to the kind of project: a Claude Code prompt (software, video games), a playtest packet (tabletop games, gamebooks), a revision brief (writing, handbooks, teaching, game design), an action plan (business) or a study protocol (research). One click switches to another kind. |

More that is true of it:

- 🔒 **Read-only means read-only.** The agents explore your project without changing it: a shell command that would write a file, delete, run another program or read your environment is refused before it runs, file reads are held to the project folder, and the project's own agent settings, plugins and hooks are not loaded. Nothing is ever written into the project; what a run produces goes to `Documents\Idea Designer` (the **Open documents** button).
- 🧠 **It remembers each project.** A project is read once and the reading is reused for every seed, as long as little has changed. The winners of earlier runs are judged alongside new candidates, the project's git history tells which designs got built, and an idea set aside because the project lacked something comes back on its own once the project has changed.
- 🃏 **Three cards, not one answer.** Design one, then the other two, or one of the set-aside ideas anyway, without paying for exploration again.
- 📄 **PDFs.** A rulebook, a gamebook or a manual is read as text by a small model; page pictures only if you ask (Claude engine).
- ⏸️ **Closing the app loses nothing.** A run waiting for you is still waiting when you reopen it; a run cut off in the middle of a step shows **Resume** and only that step runs again.
- 🌍 **Eighteen languages** for the app, and results translated into the language you choose.
- 🙈 **Nothing goes to the author.** Your project is read on your computer by your AI tool, under your account. The app talks to no server of its own.

## 🔌 Engines

| Engine | How it runs | Login | Notes |
|---|---|---|---|
| Claude (default) | Claude Agent SDK with Claude Code, bundled, no install needed | API key in Settings, or the Claude Code login on this machine | Per-step budgets, turn limits, schema-checked JSON, dollar cost reported |
| Codex CLI | `codex exec --json` in a read-only sandbox | `codex login` with ChatGPT | Effort maps to `model_reasoning_effort`; tokens reported, no dollar cost. On Windows, commands only run when `~/.codex/config.toml` sets `[windows] sandbox = "elevated"` (or `"unelevated"`); the app passes that setting through, and without it the read-only steps get a repository snapshot in the prompt instead |
| OpenCode | `opencode run --format json` with edits and shell writes denied | `opencode auth login` per provider | Any `provider/model` from `opencode models`; the `opencode/*` models are free |

Each tool runs unmodified, with your own account; signing in stays the provider's own page or command, and Idea Designer never sees your password. The Windows installer has a page, "Choose your AI tools", where you tick which of the three to install; a tool already on the computer is left as it is. On a first launch the same list opens as a wizard (the portable exe has no installer, so there the wizard is the way in), and **Set up engines…** in Settings opens it again.

Settings lists the current models for each engine, lets you pick a model and an effort for each step, and shows roughly what a run will cost. **Test selected engine** makes one tiny real call.

## 🛠️ Run from source

```
npm install
npm start
```

`npm run dev` opens DevTools and logs to the terminal. `npm test` runs the tests, `npm run typecheck` the type check. Only one copy of the app runs at a time.

```
npm run dist
```

builds the installer and the portable exe into `release/`.

### Headless

```
npm run build
node dist/cli/run.js --project <folder or github url> --idea "your seed" [--backend claude|codex|opencode] [--model id] [--pick 1] [--prompts <dir>]
node dist/cli/run.js --smoke --backend codex [--tools]
```

`--smoke` makes one tiny real call; with `--tools` the call is a read-only step that has to open a file, which also exercises the read-only rules of that engine. The Claude engine reads `ANTHROPIC_API_KEY` from the environment or the local Claude Code login.

## 📝 The prompts

Every step is a markdown file in [`prompts/`](prompts/), including [`rubric.md`](prompts/rubric.md), which defines what a good idea is. They are the heart of the app and they are here to read, change and argue with. The build puts them into the app; to try a change, edit a file and `npm start`, or point the CLI at another folder with `--prompts <dir>` to compare two sets on the same project. A setting the app cannot use (a typo in `tools`, a number that is not one) is reported in the run's Activity log with the value used instead. Each file has frontmatter:

```
tools: read-only | none      # read-only gives file reading and a few git commands
maxTurns: 60                 # Claude only
effort: low | medium | high | xhigh | max   # Claude and Codex
budgetUsd: 6                 # Claude only: the step stops when it has spent this much
timeoutSec: 1200             # every engine: the step is killed after this
candidates: 6                # diverge only: ideas per session
samples: 2                   # diverge only: independent sessions; the judge sees them all and marks ideas that recur
```

Placeholders: `{{idea}}`, `{{project_name}}`, `{{project_path}}`, `{{brief}}`, `{{rubric}}`, `{{candidates}}`, `{{chosen}}`, `{{title}}`, `{{design}}`, `{{candidate_count}}`, `{{sample_count}}`, `{{date}}`, and in explore `{{context_block}}`, `{{documents_block}}` (the project's PDFs, split into readable parts), and in expand `{{earlier_designs_block}}` (the run's earlier designs when you design another of its cards; empty on a run's first design) and `{{set_aside_block}}` (the judge's objection when you design a set-aside idea anyway; empty otherwise), in diverge and judge `{{outcomes_block}}` (what came of the designs earlier runs made for this project, read from its git history; empty when there are none), in judge `{{returning_block}}` (ideas earlier runs set aside that came back because the project changed, each with its old reason; empty when there are none), and in the Claude Code handoff `{{design_slug}}` (the design's slug, for a `Design:` line in the commit message).

## 🤝 Contributing

Issues and pull requests are welcome: a bug, a prompt that judges badly on your kind of project, a wrong word in one of the eighteen languages (the translations were written by a model and few were read by a native speaker), a Mac or Linux build. Run `npm run typecheck` and `npm test` before sending a change. `CLAUDE.md` and `.claude/rules/` say how the code is laid out and why each thing was decided.

## ☕ Coffee

Idea Designer is free, and it will stay free. If it saved you an afternoon of prompting and you feel like it, you can [buy the author a coffee on Ko-fi](https://ko-fi.com/diofisk) (also the **Sponsor** button on this page). An espresso costs about €1.20 in Italy, so it goes further than you would think. It buys nothing but the coffee: no perks, nothing unlocked, the app is the same for everyone.

[![Buy me a coffee on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/diofisk)

## 📜 License

Idea Designer is free software under the [GNU Affero General Public License, version 3 or later](LICENSE). © 2026 Dionis Kolaj.

In plain words, which are not the licence: use it for anything, study it, change it, share it. If you pass on a changed version, or run one as a service for other people, your version has to be open source under the same licence. **What you make with it is yours**: the briefs, cards, designs and handoffs a run writes are not covered by the licence.

[`NOTICE`](NOTICE) has the details, among them the permission to combine the app with Anthropic's Claude Agent SDK and Claude Code, which stay under Anthropic's own terms. Claude and Claude Code are trademarks of Anthropic; Codex is OpenAI's; OpenCode is its authors'. Idea Designer is not affiliated with or endorsed by any of them.
