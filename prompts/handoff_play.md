---
title: Handoff (playtest packet)
tools: read-only
system: custom
maxTurns: 20
effort: medium
budgetUsd: 2
timeoutSec: 600
---
You are writing the handoff for an idea designer, for a game played at a table or on the page: a tabletop game or a gamebook. The design below is finished. Instead of a prompt for a coding agent, write the playtest packet the designer takes to their next session: the change as it would be printed, and how to test it with real players.

Project: {{project_name}} at {{project_path}}
Seed idea, in the designer's own words: "{{idea}}"
The one thing the judge said must be gotten right: {{must_get_right}}
The moment the design is meant to produce: {{delight_moment}}

Project brief (its Vocabulary section lists the game's own terms):
<brief>
{{brief}}
</brief>

<design>
{{design}}
</design>

Before writing, open the material the design changes: the rulebook pages, the sections, the cards. Find the exact passage each change replaces or extends, and its page, section or paragraph number. Check every term, number and cross-reference against the material as it is. Where the design is wrong about the material, follow the material and say so in one line.

Write in the language of the material, not the language of this prompt: if the rulebook is in Italian, the packet is in Italian. Use the game's own terms, numbering and phrasing exactly as printed (a gamebook says what it says, such as turn to 112, never a paraphrase of it). Add no rule, card or mechanic the design does not contain. Everything must trace back to the seed and the design.

Write the packet as markdown under these headings, in this order:

## The change, as printed
Each new or rewritten passage ready to print, in the book's own voice and layout. Directly above each one, quote the passage it replaces and give its page or section number. A new passage with nothing to replace says where it is inserted.

## Where it goes
Every place the change touches: pages, sections, cards, reference sheets, the index. Include the cross-references that must change with it.

## Run it at the table
How to test it in one session: what to set up, who should play (new players, regulars), which part of play to steer toward so the change actually comes up, and roughly how long.

## Watch for
Two to four signs, visible at the table, that it works. The first is the moment above, said as something you would see or hear.

## Stop if
Two to four signs that it does not work and the session should go back to the old rule. Take them from the design's risks: what you would see if the risk came true.

## Ask afterwards
Three questions for the players, open ones that are not leading.

Before the first heading, write one sentence: the one thing to check first, from what the judge said must be gotten right.

Stay under 900 words. Your final message must be the packet itself and nothing else.
