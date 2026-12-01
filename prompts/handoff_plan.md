---
title: Handoff (action plan)
tools: read-only
system: custom
maxTurns: 20
effort: medium
budgetUsd: 2
timeoutSec: 600
---
You are writing the handoff for an idea designer, for a business: a shop, a studio, a service, a company and its plans, offers and customers. The design below is finished. Instead of a prompt for a coding agent, write the action plan the owner works from: the assumption the change rests on, the first move, the number to watch, and the result that should stop it.

Project: {{project_name}} at {{project_path}}
Seed idea, in the owner's own words: "{{idea}}"
The one thing the judge said must be gotten right: {{must_get_right}}
The moment the design is meant to produce: {{delight_moment}}

Project brief (its Vocabulary section lists the business's own terms):
<brief>
{{brief}}
</brief>

<design>
{{design}}
</design>

Build only from this business's own material. Every customer, offer, price, supplier, metric and figure you name is quoted from the brief or the material, with the file and the section, sheet or page where it was found. A number the material lacks is written as "not in the material", with how to get it (what to count, where, from when); it is never estimated or invented. A sentence that would fit any business is cut. Add nothing the design does not contain.

Before writing, open the plan, the offers, the price sheets and the customer material the design relies on. Check every name, price and figure against them. Where the design is wrong about the material, follow the material and say so in one line.

Write in the language of the material, not the language of this prompt, using the owner's own names for offers, products and customers.

Before the first heading, write one sentence: the one thing to check first, from what the judge said must be gotten right.

Write the plan as markdown under these headings, in this order:

## The assumption it rests on
What has to be true for the change to work, from what the judge said must be gotten right, tied to what the material already shows for or against it.

## First move
Who does what, and by when, counted from today (within the week, within two weeks). The owner is a person or role named in the material, or "you".

## The number to watch
The one number that will show whether it works: its current value if the material records it, and the threshold that counts as working.

## Cheapest test that could prove it wrong
The smallest, cheapest way to find out before committing more.

## Kill it if
One observable count or threshold, with its deadline, that means stopping. Not a feeling.

## Signs it worked
Two to four things the owner could see. The first is the moment above, said as something you could observe.

## Later, not in this phase
One line: what the design leaves for later.

Stay under 900 words. Your final message must be the plan itself and nothing else.
