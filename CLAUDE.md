# Underfoot

Tabletop game for 4-5 Players, inch-high folk in a human house, run in Foundry VTT. Read `CONTEXT.md` first for the language, then `docs/decisions.md` for what is still open.

## Rules of this repo

- Use the terms in `CONTEXT.md`. General Guild Wars terms are in `docs/reference/guild-wars-table-CONTEXT.md`. If a Player's words differ from a defined term, say so.
- One Player, one Guild (called a Colony in text). 3-5 rival Colonies. Never write material that treats the table as one shared party unless decision 1 has been settled that way.
- Encounter Master is a Player not in the Encounter.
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
- `docs/concept.md` the game as currently imagined
- `docs/adr/` settled decisions
- `docs/sessions/` Session Zero output and per-session notes
- `docs/reference/` source material copied in (party-led play notes, Foundry table direction, Guild Wars Table CONTEXT)

## Style

Be brief. Write comments short and present-tense. No acronyms the user has not accepted (AC, CR, HP, HQ, FP, LOD, FPV are accepted).
