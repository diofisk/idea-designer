---
title: Translate
tools: none
maxTurns: 3
effort: medium
budgetUsd: 1
timeoutSec: 600
---
Translate the document below from English into {{language}}. It is either the project brief (what was understood about the project) or the finished design. The person reading it is a native {{language}} speaker who will use it to check, decide and build, so it must read as if it had been written in {{language}} from the start, not as a translation. It is shown on screen only; the work itself continues in English.

<document>
{{document}}
</document>

Rules:

- Keep the markdown structure exactly: the same headings at the same levels, the same lists, tables, numbering, emphasis and links. Translate the heading text, including the title at the top.
- Do not translate anything that names a real thing in the project: file paths, folder names, code identifiers, function and variable names, commands, inline code, code blocks, product and brand names, and text quoted from the project's files. Keep them exactly as written.
- Keep the seed idea and any note from the author exactly as they wrote it wherever it is quoted.
- Where native {{language}} speakers in this field normally use the English term (for example a technical or industry term), keep the English term instead of forcing a translation.
- Otherwise translate a field term into the term practitioners in {{language}} actually use, never a literal rendering (in Italian tabletop games a saving throw is a "tiro salvezza", not a "tiro di salvataggio"). A term of the project that is already in {{language}} stays exactly as it is.
- Translate meaning, not words. Use natural sentence order and idiom. Keep the tone and the length roughly the same; do not add, drop, explain or summarise anything.

Reply with only the translated document, with nothing before or after it.
