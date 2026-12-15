# Underfoot

A tabletop game for 4-5 Players: folk 10 mm tall living in a human house. Played weekly in Foundry VTT. The Guild Wars Table layer, if used, runs between sessions. This file is the language of the game and the shared picture of its world. The general Guild Wars terms (Guild, Patron, Token, Encounter, Tender, Session, Month, Weather, Operation...) are in `docs/reference/guild-wars-table-CONTEXT.md` and are used here unchanged unless this file renames or redefines them.

**Status:** concept. Two decisions are open (`docs/decisions.md`), and one question below, which is with the Players. *(open, decision N)* and *(open, question N)* mark what depends on them. *(proposed)* marks a word or fact not yet confirmed.

## Standing constraints

- The Players act as one party. One standing GM runs the table and plays no character (`docs/adr/0001-one-party-one-standing-dm.md`).
- Randomness is always seeded. Never `Math.random`.
- If the Guild Wars world is used, ground changes are audited and the ground stays manifold.

## The world so far

### Stated by the game runner

- One house, modern and residential. Folk live behind its skirting boards.
- Semi-officially, the House is a real one in Wellington, New Zealand. Wētā, bees, cicadas, beetles, velvet worms, glowworms and geckos are its common foes, with mice and small birds above them (`docs/creatures/bestiary.md`).
- Magical creatures live there too. Mephits are Nature taking shape, here to spoil someone's day. A local magician, Old Bodkin *(proposed)*, builds golems from parts to hand (`docs/creatures/magical.md`).
- Moulds, and animated, flytrap-like plants, are dangers of the House too (`docs/creatures/flora.md`).
- Rooms include the Kitchen, Living Room, Bedrooms, Games Room, Garden, Shed, Basement and Attic. Other Rooms hold other Villages.
- At Session Zero the Players choose: their Colonies in one Village, or spread across Rooms.
- Combat is mostly avoided, being very fatal. Rats, cats and dogs are why Colonies run Operations, not wars.
- Fights meant to be fought: Colony against Colony, or against spiders, ant swarms, centipedes and mosquitoes. Rarely something truly deadly: a rat or a wren, which can be fought but is deadly.
- Humans do not know of Folk. Being noticed is a Threat, and nobody negotiates with the Household.
- The source of magic is unexplained until the Players dig.
- Scenes are seen top down; other views are for art only. The whole House is also shown as a cutaway dollhouse.
- Folk build from what is to hand. A Village's look follows its materials.
- Villages are hidden: a human glancing in misses them.
- There is magic: Boon cards include magic items.
- Players shape the world. They pick only from cards the game runner makes, and more cards join as a result of what Players do.
- A fallen pencil is a fallen tree trunk. A cat's paw on the floor is dread.

### Drafted, unconfirmed

- The Household is Weather made of habits, on a seeded calendar that Folk can learn to read. Heating, steam, leaks and the weekly clean are the weather of the House.
- Colonies trade, raid and ally over pantry routes and Warm spots.
- Each Colony has its own Household Spirit: the Hearth, the Pilot Light, the Cuckoo Clock, the Weathervane, the Dust.
- Fourteen Room kinds, each with Terrain, Routes, Warm spots, creatures and goods (`docs/world/rooms.md`).
- Rooms trade because each lacks something another has (`docs/world/trade.md`).
- Thirteen Encounter shapes, switched on by the state of the world (`docs/world/encounters.md`).
- Eight Village styles, from Matchwood to Bark and shell (`docs/world/village-styles.md`).
- A first Deck of 68 Boon cards and 111 Threat cards (`docs/deck/library.md`).

## Language

### Folk and powers

**Folk**:
The people of the House, 10 mm tall. Ordinary player-character races at their normal rules size; the *world* is what is big. See Scale.
_Avoid_: minis, tinies, little people, shrunk humans

**GM**:
The one person who runs the table, loads Scenes, holds their secrets and runs everyone the Players do not. Plays no character.
_Avoid_: DM, Encounter Master, game runner

**Party**:
The Players' characters, one group that travels together. A Mission's Encounters are played by those who joined it (`docs/adr/0008-missions-are-joined.md`).

**Colony** *(open, question 8)*:
Underfoot's name for a Guild, in text a Player reads. In contracts, saves and code it stays `guild`. Whether each Player runs a Colony with a squad of characters, or the party is one Colony, is open.
_Avoid_: tribe, clan

**Household Spirit**:
The Underfoot kind of Patron. Each Colony's is a different one: the Hearth, the Pilot Light, the Cuckoo Clock, the Dust. Wants its Colony to thrive, has no power over the Household.
_Avoid_: god, ghost

### The Household

**Household**:
The humans, pets and the house's own machinery. Never a Player, never a Guild, never negotiates. It is Weather made of habits: a schedule that Colonies read, plan around and sometimes break.
_Avoid_: the GM, the world, NPCs (a Household member is not an NPC; it has no stat block until it is a Threat)

**Household Clock**:
The Household's schedule as a seeded calendar: who is home, when the heating goes on, the weekly clean, the monthly big clean, holidays, a new pet. Readable in advance by Folk who watch it. Drives Weather and Month-scale Threats.
_Avoid_: timer, event deck

**Big Event**:
A Month-scale Threat that comes from the Household Clock and is not an enemy: the vacuum cleaner, the spring clean, the exterminator, the move-out. Nobody fights it; Folk prepare or flee. It hits everyone at once.
_Avoid_: boss (a boss is a Foundry Encounter)

### Places

**House**:
The whole map: one house and its garden, as a graph of Rooms joined by Routes, on several Levels. The house is the dungeon; modern objects are the furniture.
_Avoid_: dungeon, level (a Level is a floor of the House)

**Level**:
A floor of the House: basement, ground, upper, attic, and the garden outside.
_Avoid_: storey, cellar, loft

**Room**:
The Underfoot kind of District: a space with a use (kitchen, pantry, bathroom, garage) and the Terrain a Colony can stand on (carpet, lino, tile, shelf, soil). Each Colony lives in a Room's nook.
_Avoid_: zone, area, biome (a Guild Wars Biome is a climate), lounge (say Living Room)

**Route**:
A way between Rooms the Folk can use: skirting board, pipe, cable run, vent, stairs edge, the gap under a door. The Underfoot kind of street. Some Routes are only open by Weather or by the Household's schedule. Not a Guild Wars Trade Route, which leads to an outside power.
_Avoid_: path, corridor

**Wall space**:
Any hidden space inside the structure of the House: in its walls, floors and ceilings. Wood framing, cinderblock, between floorboards, above the ceiling: all "in the walls".

**Nook**:
Where a Colony's HQ is: behind the skirting board, in the airing cupboard, under the sink. Chosen in Session Zero.
_Avoid_: base, den

**Village**:
A settlement of Folk in a Room. At Session Zero the Players choose whether their Colonies' Nooks share one Village or spread across Rooms. A Village with no Colony in it is run by no Player. Unlike a Guild Wars Village, it can hold a Colony.
_Avoid_: town, colony (for a place)

**Village style** *(proposed)*:
The look of a Village, following from the building materials its Room offers.

**Scene**:
One tactical overview map of one place, with who and what is in it: a Village, a hostile place, or a place to explore. Can be revisited at any time. Keeps what happened there, and the GM can change it between visits. May host several Encounters over the game, or none. Prepared in full before it is played, so playing it needs no further help.
_Avoid_: level, stage

**Home scene**:
The world map: a cutaway dollhouse view of the whole House, tracking Missions (known, current, finished), places found, status notes and counters the GM names and chooses to show. Brought up to date at Encounter Closure. A Scene, kept always.
_Avoid_: overworld

**Hotspot**:
An area of a Scene's picture that answers to hover and click. The GM reveals it to the Players.
_Avoid_: anchor, link, pin (a pin is Foundry's own map note)

**Encounter**:
Anything that happens in a Scene, apart from talk the Players start and shopping: a fight, a trap, a puzzle, someone who comes to them. Needs no second side. Whatever it needs belongs to it. Either part of a Mission, or random: from the Encounter draw. Broader than a Guild Wars Encounter.
_Avoid_: event

**Mission**:
A piece of storyline Players can take on, with the Scenes and Encounters it needs. Offered at a Hotspot, where Players join it, or chosen by Pitch vote. Each says how many Players it needs, one or more. Prepared between sessions. The party gains a character level only when it succeeds at a Mission; failing or walking away gives none. There is no XP.
_Avoid_: story Encounter (for the whole), quest

**Schedule**:
The next Encounter of each joined Mission, confirmed ones (with all their Players) before pending ones, each in the order it got there, as the Players see them on the Home scene. The GM may reorder it at any time.
_Avoid_: queue

**Foe player** *(proposed)*:
A Player not in an Encounter who runs its enemy creatures. The GM still runs the table.
_Avoid_: Encounter Master, guest GM

**Pitch**:
A title and a few lines offering a Mission that is not built yet. Players vote between Pitches, one vote each; the GM says on sending whether the vote is open or secret, and breaks ties. The GM then builds the winner. Losing Pitches stay in the GM's private list for later votes.

**Encounter Closure**:
What the GM runs at the end of every Encounter: rewards, any Boon won goes to a hand, the Home scene is brought up to date, and the GM privately decides what is next.

**Danger check** *(proposed)*:
At night, in camp or on travel, the GM asks whether something comes. The GM picks the mood: Quiet (1 in 6), Uneasy (1 in 3) or Dangerous (1 in 2). A seeded chance answers, and the GM may overrule. A yes starts an Encounter draw.
_Avoid_: wandering monster roll

**Stock map**:
A general-purpose Scene for one Room kind, made ahead, so a drawn Encounter can be played at once when no Scene fits.

**GM Journal**:
The GM's private record of the campaign as played: events, people, places, Missions, Encounters and Scenes.
_Avoid_: journal (alone; Foundry's journals are a different thing)

**Arrival spot**:
A named place in a Scene where the party appears. One for each way in.
_Avoid_: spawn point

**Warm spot**:
A place that is warm and dry only some of the year: the radiator, sunlit sill, back of the fridge. Colonies fight for them. Heating season and sunlight move them.
_Avoid_: resource node

**Next Door** *(proposed)*:
The outside power beyond the cat flap, source of strange goods.

### Danger and conflict

**Menace**:
How dangerous a creature is by its real size against the Folk. A rat, a cat, a dog are a Menace of the world: avoided, lured, rarely fought, and deadly when they are. A spider or an ant is fightable.
_Avoid_: CR (CR still exists as the rules number; Menace is what makes a creature feel wrong to fight)

**Raid**:
A Colony's Operation against another Colony, or against a Household store (the pantry, the biscuit tin). Raiding another Colony is an Encounter with two sides.
_Avoid_: attack, heist (a heist is one kind of Raid)

### Session Zero

**Session Zero**:
The first meeting, where Players' choices shape the House: Colonies, Nooks, Spirits, histories, hopes, fears and first Pairs *(open, decision 3)*.

**History**:
A past between two Colonies, drawn out by a question put to one Player: a dispute, a secret, a debt.
_Avoid_: backstory

### Money

**Poppy**:
A poppy seed, the smallest money. Stands where the rules say copper.
_Avoid_: copper

**Cog**:
The worth of one tooth of a gear from a watch or other fine machine. Stands where the rules say silver; a 24-tooth gear is 24 Cogs. Folk count Cogs, not gears.
_Avoid_: silver

**Shell**:
A palm-sized disc of beetle shell, such as huhu or ladybird. Stands where the rules say gold.
_Avoid_: gold

**Gem**:
A rare small treasure: a watch ruby, a perhaps radioactive speck from a watch face, an especially pretty polished piece of glass or sand, or a chip of true gemstone. Each has its own worth: appraised by the Players, then sold or bartered.
_Avoid_: platinum

### Cards

**Boon card**:
A card holding something good: a magic item, a one-time use or a special effect. Either kept by a Player or set off at a certain time. Each has a real rules effect taken from the dnd5e library (`docs/deck/effects.md`), and is also a Foundry item, except an event card (Ringing Phone, Power Cut, Ant Debt, Cork Float). A rare Boon cannot be picked before party level 5, a very rare one before 11.

**Threat card**:
A card holding a dangerous situation or an enemy NPC. Either kept by a Player or set off at a certain time. Not a Guild Wars Threat: it has no rank.
_Avoid_: Threat (alone), Event Card

**Threat modifier**:
A hazard or event Threat card: not an enemy for a whole Encounter. It is drawn with the Encounter's Threat (a creature or a named NPC); if it fires during the Encounter, the GM may use it, and if not it is left. A Threat on its own is an enemy.
_Avoid_: Event Card

**Card number**:
Each card's own number. It never changes.

**Twin**:
The linked card on the other side: a Threat for a Boon, a Boon for a Threat. Each shows the other's name. Not every card has one, and a Player's Pair need not be Twins. When an Encounter starts and the first card drawn has a Twin, the Twin is fetched from the Deck as the second card (see Encounter draw).
_Avoid_: paired card (a Pair is what a Player picks)

**Encounter draw**:
How cards start an Encounter. Draw a card from the Encounter stack. If it has a Twin, fetch the Twin from the Deck as the second card; if not, draw a second card. A card that matches the Room (dark, lounge...) is in the Encounter. A Threat and a Boon together are both in. Two Threats, or two Boons, are not in. A random Encounter now draws three cards: a Threat, a Threat modifier and a Boon (`docs/adr/0009-three-cards-a-threat-modifier.md`); the Boon is the Twin of the Threat, else of the modifier, else any that suits the Room. What is not discarded defines the Encounter. If nothing remains, the Encounter is empty and the party has free passage. Other edge cases: `docs/deck/rules.md`.

**Keep**:
The mark of a card a Player keeps in their hand. A Player plays a kept Boon out of their hand to create its item, and gives the item to a character.
_Avoid_: Hold

**Hand**:
The cards a Player keeps, shown with a hand icon. A Player's hand holds Boons only: no Threat goes into it, at this stage. The GM's own hand may also hold a drawn Threat and Threat modifier, kept for later (`docs/adr/0009-three-cards-a-threat-modifier.md`). A Boon arrives when the Player defeats an Encounter it was present in.

**When**:
The mark of a card that goes off at the moment it names.

**Deck**:
The Boon cards and Threat cards Players can pick from. New cards are added to it because of what Players do. Nobody makes up a card during play.

**Reserve** *(proposed)*:
Cards that exist but are not yet in the Deck.

**Pair**:
One Boon card and one Threat card a Player picks from the Deck and adds to the Encounter stack together. The Threat pays for the Boon.

**Encounter stack**:
The cards in play: one random starting Threat card per Player, every picked Pair, and Deck cards put there because of what Players do. Drawn from, by seed, during an Encounter, travel and the like.
_Avoid_: Deck (for the cards in play), encounter table

**Discard**:
Where a drawn card goes.

## Scale

A Folk is **10 mm** tall and plays as a normal Medium creature about 5 feet tall; the house is enormous. 10 mm of the real world is 5 feet of play, so one Foundry square is 10 mm of real floor. Distances convert at **150 to 1**: 1 cm of real distance is 1.5 m of play (about one square), so a 30 cm book is a 45 m wall, about 150 feet. Use 150 for every real distance (heights, gaps, spans); Folk themselves stay 10 mm tall. A creature takes its true size on the map; how hard it is to fight is tuned separately (`docs/adr/0002-folk-10mm-one-square-10mm.md`).

## Play (shape, subject to the open decisions)

- Between sessions: Household Clock ticks; Weather runs.
- Session night: the party moves between Scenes as it chooses; the GM loads each in Foundry and may make or change Scenes during play. Smaller skirmishes may be resolved in the side-view platformer combat service *(open, decision 4)*.
- Session Zero builds the world around what the Players pick *(open, decision 3)*.
- The session loops: play an Encounter, run Encounter Closure, repeat (`docs/encounter-loop.md`).
- An Encounter from the cards starts with the Encounter draw.
- When the party moves to a new Scene, the GM triggers **Enter Room**: one Threat of that Room, from the reserve, joins the Deck.

## Open questions

In the order to settle them. The open decisions stay in `docs/decisions.md`; some questions are with the Players.

| # | Question | Clash or gap | Recommendation |
|---|---|---|---|
| 8 | Which game style: each Player runs a Colony with a squad of characters (Guild style), a party in a sandbox, or a mix? | Colony, Spirit, History, Pair, Raid assume rivals; ADR 0001 says one party. Players' poll, December 2026: sandbox 2, squad and guild against guild 2, rollercoaster story 0 | With the Players. A mix: one party, with the Colony as its home |

## Words that clash

| Seen | Where | Recommendation |
|---|---|---|
| `level` for an accepted Pair | `tools/deck.mjs` | Say accepted; Level is a floor |
| kick boards | `art/cues.md` | Skirting board; a kickboard sits under kitchen cupboards |
| cellar, loft | `docs/archive/concept.md` | Basement, Attic |
| little people | `docs/archive/concept.md` | Folk |
| town | `art/town.png` | Village |

## Not in scope

- Real-world accuracy of house plans, measurements or pest control.
- Any game that is not Underfoot. Other concepts live in `Guild-Wars-Table/docs/IDEAS/ideas.md`.
