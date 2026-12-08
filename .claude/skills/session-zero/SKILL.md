---
name: session-zero
description: Run or plan Underfoot's Session Zero with the table: settle the open decisions, take class picks, sow histories between Colonies, collect threat and boon pairs, choose Nooks. Use when the user is about to meet the table for the first time, or asks how to start a campaign.
---

# Session Zero

Read `CONTEXT.md` and `docs/decisions.md` first. Session Zero turns four open decisions and the Players' choices into one brief that `world-from-picks` can build from. Write the result to `docs/sessions/00-session-zero.md`.

## Before the table

If a decision in `docs/decisions.md` is still open, say which, and offer the recommendation. Do not settle one for the table. If the user settles it, write an ADR (`domain-modeling`).

## Running order (about 90 minutes)

1. **Pitch (5 min).** Read the pitch from `docs/concept.md`. Say one thing the game is not: nobody is the DM.
2. **Colonies (10 min).** One Player, one Colony. 3-5 Colonies. Each Player names their Colony and picks a Leader class from the five. Note duplicates; a table needs at least three distinct picks.
3. **Nooks and Spirits (10 min).** The table first chooses: one shared Village, or spread across Rooms. Each Colony then picks a Room and a Nook, and a Household Spirit. Spirits are all different. No two Colonies share a Room's best Warm spot.
4. **Histories (15 min).** Give each Player two or three unique questions about another Colony's Player (see `docs/reference/party-led-play-notes.md`): a dispute over an item, a secret traded, a debt. Subtract or add the item. Write the answers down. They become standing Standing between Colonies. Every question names two different Colonies.
5. **Hope and fear (10 min).** Each Player writes what they hope to find and what they fear in the House.
6. **Threat and boon pairs (15 min).** Hand out `docs/deck/player-handout.md` and the Deck (`docs/deck/library.md`). Each Player picks Pairs privately. Enter them in `docs/sessions/pairs.md` and mark the accepted ones level (`docs/deck/rules.md`). A pair that is not level is returned. Once the brief has its seed, run `tools/deck.mjs start` for the starting Threats.
7. **Warm spot and Route claims (10 min).** Each Colony names one Route it wants open and one it fears.
8. **Close (5 min).** Read back the brief.

## The brief (write this)

- Table: names, Colonies, Leader class, Nook, Spirit.
- Decisions: which settled, which still open.
- Histories: each answer, with the Colonies it ties.
- Hopes and fears.
- Village: shared or spread.
- Pairs stay in `docs/sessions/pairs.md`, not in the brief. Never reveal who picked which card.
- Seed: a fresh seed string, written in the brief. Everything the next skill generates comes from it.

## Rules

- Never tell Players what is planned and what is not.
- Never write a Colony's secret into a shared document the Players read.
- The facilitator is not a Colony and does not receive a Nook. The standing DM plays no character and runs no Colony.
