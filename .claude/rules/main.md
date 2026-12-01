---
paths:
  - "src/main/main.ts"
  - "src/main/fsx.ts"
  - "src/main/settings.ts"
---

# The main process: window, IPC, settings, files

- `src/main/main.ts`: window, IPC, run bookkeeping, settings, the auto/screenshot dev flags. Logs to `%APPDATA%\Idea Designer\idea-designer.log`. The window never leaves its own page (`will-navigate` is always prevented; http(s) links open in the browser), and every IPC handler goes through `handle()`, which refuses a call that is not from the top frame of the app's own `index.html`. The bridge has no call that takes an arbitrary path: `shell:showInFolder` accepts only a path the named run saved or lists in its outcomes. Startup (`start()`) never blocks the window: a prompt file or run record that cannot be written becomes a notice the window toasts once (`app:notices`).
- `src/main/fsx.ts`: `writeFileAtomic()` (unique temp file, rename, one queue per file) for run records, settings and manifests. `src/main/stats.ts`: `addStats`, `totalSpend`. `src/main/settings.ts` keeps an unparseable `settings.json` as `settings.broken-<stamp>.json` instead of writing defaults over it.
- Strip the parent Claude Code session's env vars before spawning the SDK (see `STRIP_ENV` in `main.ts`) so the app runs correctly when launched from inside a Claude Code session. An `ANTHROPIC_API_KEY` in the environment is passed on and outranks the Claude Code login (checked 2026-11-10), so the login label and the Settings hint say so (`hasEnvKey`).
