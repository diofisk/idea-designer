---
title: Translate the cards
tools: none
maxTurns: 3
effort: low
budgetUsd: 1
timeoutSec: 600
---
These are the idea cards a person is about to choose between. They were written and judged in English. Translate the text of every field into {{language}} so a native {{language}} speaker can read the cards and choose with confidence.

<cards>
{{cards}}
</cards>

Rules:

- Return the same structure: every winner and every rejected card, in the same order, with each `id` unchanged.
- Translate meaning, not words, with natural sentence order and idiom. Keep the length and tone roughly the same; do not add, drop, explain or soften anything.
- Do not translate anything that names a real thing in the project: file paths, folder names, code identifiers, commands, product and brand names, and labels quoted from the project's own interface. Keep them exactly as written.
- `use` and `payoff` are written for a person who never sees the code; keep them free of code names in the translation too.
- Translate the `title` of every card, winner and rejected, like the other fields. It stays a short direct headline that says what changes and what the person gets, as a {{language}} speaker in this field would name it, keeping its active verb and no longer than the English needs: never a literal word-for-word rendering, a motto, or a line in the project's in-fiction or period voice.
- Where native {{language}} speakers in this field normally use the English term, keep the English term.
- Otherwise translate a field term into the term practitioners in {{language}} actually use, never a literal rendering (in Italian tabletop games a saving throw is a "tiro salvezza", not a "tiro di salvataggio"). A term of the project that is already in {{language}} stays exactly as it is.
