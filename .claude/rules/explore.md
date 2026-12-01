---
paths:
  - "prompts/explore.md"
  - "src/main/contextFile.ts"
---

# Explore and the brief

- The explore prompt classifies the project (software, video game, tabletop game, gamebook, writing, handbook, game design, business, research, teaching, mixed) under a `## Kind` heading and the later steps write in that vocabulary. The software path keeps the original code-reading instructions verbatim; do not soften them.
- Explore traces one real path start to finish, opens up to eight images, and checks docs against the project; the brief gains `## A walk through it`, `## Docs versus reality`, `## The author's view` (a few lines read from how the author wrote it, or "Not clear from the material"), and `## From the author` when the run has a context note ("What should it know?" in the composer, `run.context`, `--context`, rendered into explore as `{{context_block}}`; the composer's "Load from file…" fills the box from a .txt or .docx via `src/main/contextFile.ts` (mammoth for .docx, capped at 40,000 characters), so the person can still edit it. The Node bundles get a `createRequire` banner in `scripts/build.mjs` because mammoth is CommonJS).
- Explore does not know the seed (2026-11-11): its brief is the reading of the whole project that every idea on it starts from, and it no longer writes "Relevant to the seed"; `prompts/focus.md` writes that section per run. The software path's code-reading instructions were left word for word.
- Kind of project: the app never asks. Explore decides it from the files (the `## Kind` line); `prompts/explore.md` carries reading guidance for tabletop games, gamebooks, writing, handbooks and teaching. A picker with tiles existed briefly on 2026-11-07 and was removed at the author's request: the agent should understand the kind itself.
