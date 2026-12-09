# Threat and boon Deck

*Draft.* Party-led method *(open, decision 2)*, from `docs/reference/party-led-play-notes.md`.

## Contents

- The Game starts with one threat per player.  These are randomly drawn from the threats deck.
- Players pick their cards in Foundry (Underfoot Cards).
- All cards, with Twins: `library.md`.

## Pairs

- A Player picks a Boon card and a Threat card together (`player-handout.md`).  The Threat pays for the Boon.
- A rare Boon cannot be picked before party level 5, a very rare one before 11 (`docs/adr/0007-boons-from-the-library.md`).
- A Pair goes straight into the Encounter stack. A Player has one Pair in play until the GM lets them add another.

## Enter Room

When the party moves to a new Scene, the GM triggers **Enter Room** and names the Room kind. One Threat from the reserve that names that Room (or one of its tags) joins the Deck, chosen by the seed. A card for anywhere does not count. If none is left, nothing is added. Needs the starting Threats drawn first, for the seed.

## Encounter draw

How cards start an Encounter, as the GM described it. Needs two cards.

1. Draw a card from the Encounter stack.
2. If it has a Twin, fetch the Twin from the Deck as the second card. If not, draw a second card.
3. A card that matches the Room (dark, lounge...) is in the Encounter.
4. One Threat and one Boon: both are in.
5. Two Threats, or two Boons: they are not in.
6. What is not discarded defines the Encounter.

*Open, my reading until the GM says:*

- Rule 5 yields to rule 3: a Room match stays even when both cards are the same side.
- Both same side and neither matches the Room: nothing remains. The Encounter is empty and ends; the party has free passage. *(Settled by the GM.)*
- The Twin is not in the Deck (already in the stack, a hand or the Discard): treat the card as having no Twin and draw a second.
- Every card drawn ends in the Discard; the cards that are in define the Encounter.

- A card for anywhere does not "match the Room"; only a card that names the Room or one of its tags does.

Built: Table tab, **Start Encounter** (pick the Room). Chat goes to the GM, or to everyone with "show everyone".

## Hands

- A hand holds Boons only. No Threat goes into a Player's hand, at this stage. *(Settled by the GM.)*
- A Boon goes into a Player's hand when they defeat an Encounter the Boon was present in. *(Settled by the GM.)*
- *Open:* who gets it when more than one Player takes part. Until settled, the GM chooses.

Built: Table tab, **Boons in the last Encounter**: pick the Player, **Defeated: to their hand**. Only the last Start Encounter is listed.

## Card row

One card per row: `| no | id | boon or threat | twin |`.

- **no** is the Card number: unique across both tables, never changed. A new card takes the next free one.
- **id** is shared by Twins.
- **twin** is the other card's number. Both rows must name each other. Blank for none.

The card cell: `**Name**<br><sub>Kitchen, wet</sub><br>[Keep] Text.` The small line takes Room kinds or tags (`docs/world/rooms.md`). Leave it out for anywhere.

## Tool

Needs Node. The seed is the one in the Session Zero brief.

```
node tools/deck.mjs check
node tools/deck.mjs draw --seed "<seed>" --month 1 --room kitchen
```

- `--library` adds every suggested card.
- `--dry` shows the draw without spending it.
- The tool picks cards that fit the Room, and does not repeat one within a Month. Draws are logged in `docs/deck/deck-log.json`. Its stack holds only the starting Threats: Pairs live in Foundry.
- It prints name, Rooms and text, never author.
- The same seed, Month and cards give the same order. A new card slots in without reordering the rest.
