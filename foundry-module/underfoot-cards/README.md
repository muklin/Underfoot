# Underfoot Cards

Foundry 13 module for the Boon and Threat cards.

Reserve → Deck → Encounter stack → Discard, plus a held hand per Player.

## Install

1. From the repo: `node tools/build-module.mjs`
2. Link this folder into Foundry (PowerShell):
   ```
   New-Item -ItemType Junction -Path "$env:LOCALAPPDATA\FoundryVTT\Data\modules\underfoot-cards" -Target "K:\UnityProjects\Underfoot\foundry-module\underfoot-cards"
   ```
3. Restart Foundry. Enable **Underfoot Cards** in the world.

## First use (Gamemaster)

Open **Underfoot cards** in the token tools on the left, then the **Table** tab.

1. **Set up or update cards.** Choose where new cards go: Deck or reserve.
2. To hold cards back, move them from Deck to Reserve.
3. **Draw starting Threats** with a seed you choose. This works once.
4. **Make Boon items.** Builds the folder "Underfoot Boons" from the dnd5e library; press again after card changes. Copies already on characters are not changed.

Pick a Pair hides rare Boons until the party is level 5, very rare until 11 (the highest level among Players' characters). The GM sees all.

Players need the dnd5e setting **Allow Summoning** and the **Create New Tokens** permission to use a summoning Boon.

## Play

The Gamemaster runs the cards, as the GM.

| Who | Does |
|---|---|
| Any Player | **Pick a Pair**: one Boon and one Threat card go straight into the Encounter stack. One Pair in play per Player |
| Any Player | **My hand** (token tools) shows or hides your hand as a fan of cards at the bottom of the screen. Hover a card to see a large copy above it; click a Boon to play it. The card goes to the Discard and its item (from the folder "Underfoot Boons") goes into your character's inventory. An event card makes no item: chat says what happens |
| Gamemaster | **Table** tab, **Start Encounter**: the Encounter draw for a Room (`docs/deck/rules.md`) |
| Gamemaster | **Table** tab, **Boons in the last Encounter**: when it is defeated, pick the Player and the Boon goes into their hand |
| Gamemaster | **Table** tab, **Pairs in play**: see who added what, let one Player (or everyone) add another |
| Gamemaster | **Table** tab, **Enter Room**: when the party moves to a new Scene, one Threat of that Room joins the Deck from the reserve |
| Gamemaster | Draw (any Room or one), move cards between places. Only a Boon can go into a hand |
| Gamemaster | See the Encounter stack, undo |

Hover a card in the Pick a Pair lists to read its text. Cards show their Twin by name; numbers are not shown.

The module setting **Who may draw and move cards** can let any Player do the third row.

A Gamemaster must be connected for Players to pick, draw or move.

## New cards

Add rows to `docs/deck/library.md` with the next free number (`docs/deck/rules.md`), run the build, then **Set up or update cards**.

## Macros

For a scene or item that adds cards. A macro has the rights of whoever triggers it.

```js
const cards = game.modules.get('underfoot-cards').api
await cards.addToDeck('Honey Drop')
await cards.addToStack(['Moth Cloud', 'Snip'], { top: true })
await cards.move('Honey Drop', 'discard')
await cards.draw({ room: 'pantry', showAll: true })
```

## Limits

- Hidden means hidden on screen. Foundry sends card data to every Player's browser.
- Draw order comes from the seed. Foundry's own Shuffle and Draw buttons ignore it.
- One of each card.

## Tests

`node --test tools/module.test.mjs`, against a stand-in for Foundry.
