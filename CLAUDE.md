# Underfoot

Tabletop game for 4-5 Players, 10 mm folk in a human house, run in Foundry VTT. Read `CONTEXT.md` first for the language, then `docs/decisions.md` for what is still open.

## Rules of this repo

- Use the terms in `CONTEXT.md`. General Guild Wars terms are in `docs/reference/guild-wars-table-CONTEXT.md`. If a Player's words differ from a defined term, say so.
- One party, one standing GM who plays no character (`docs/adr/0001-one-party-one-standing-dm.md`). Older text about an Encounter Master is stale. Colonies stay; whether they are rivals, one per Player, or the party's shared home is open (`CONTEXT.md`, question 8).
- Randomness is seeded. Any generator you write takes a seed and never calls `Math.random`.
- Do not settle an open decision silently. Mark text that depends on one *(open, decision N)* until an ADR in `docs/adr/` settles it.
- Sibling repos are read-only references: `K:\UnityProjects\Guild-Wars-Table` (the game and `CONTEXT.md`), and `gw-*` service repos beside it (contract, orchestrator, world, build, characters, combat). Do not edit them from here.
- Nothing is pushed anywhere without being asked.

## Skills (in `.claude/skills`)

Underfoot: `session-zero`, `world-from-picks`, `session-prep`, `scale-check`.
Process (copied from Guild Wars Table): `grilling`, `grill-me`, `grill-with-docs`, `domain-modeling`, `research`, `handoff`, `to-spec`, `to-tickets`, `wayfinder`, `prototype`, `writing-great-skills`.

Use `/grill-with-docs` to settle a decision: it writes the ADR and updates `CONTEXT.md` as terms firm up.

## Layout

- `CONTEXT.md` language
- `docs/decisions.md` open decisions with a recommendation each
- `docs/archive/` older direction, history only
- `docs/encounter-loop.md` how sessions run and content is prepared
- `docs/adr/` settled decisions
- `campaign/` the GM Journal: what happened, people, places, Missions, Scenes (`campaign/README.md`)
- `docs/sessions/` Session Zero output (the play log is `campaign/log/`)
- `art/` map pictures (not in git)
- `docs/reference/` source material copied in (party-led play notes, Foundry table direction, Guild Wars Table CONTEXT)

## Style

Be brief. Write comments short and present-tense. No acronyms the user has not accepted (AC, CR, HP, HQ, FP, LOD, FPV, GM are accepted).
