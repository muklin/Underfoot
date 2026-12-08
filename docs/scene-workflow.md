# Scene workflow

*Agreed in grilling; awaiting final confirmation. Nothing built yet.*

**Goal:** from a chosen concept to a playable Scene in about 15 minutes.

Missions are built between sessions (`encounter-loop.md`); building mid-session is the exception.

## Steps

| # | Who | What |
|---|---|---|
| 1 | GM | Asks in chat: description, any Encounters, picture path now or later |
| 2 | Claude | Writes words, people, loot at once. No questions; fills gaps |
| 3 | Claude | **First check:** list in chat. Keeps writing; applies changes after |
| 4 | GM | Makes pictures: map (one per floor), tokens. Raw image → Nano Banana 2 → optional Blender |
| 5 | Claude | From final map: floors, walls, doors, lights, arrival spots, placements |
| 6 | GM | In Foundry: our add-on lists Scene folders; push one |
| 7 | GM | **Second check:** nudge walls, lights, placements |

- Clock covers Claude's work and the push; picture-making is outside it. GM hands-on about 5 minutes.
- Meanwhile GM keeps Players busy: shopping, talk, or a fight drawn from the Encounter stack.

## What a Scene gets

Claude proposes these; GM adds or strikes.

| | Village | Hostile place | Exploration |
|---|---|---|---|
| Overview, read-aloud, walls, lights, arrival spots, ways out | yes | yes | yes |
| People with dialogue pages | 4–6 | none | none |
| Shops | 1–2 | none | none |
| Missions | 2–3 | 0–1 | 0–1 |
| Creatures, placed hidden | none or few | main content | none |
| Traps, puzzles, dangers | none | 0–1 | main content |
| Loot piles | few | several | several |
| Pictures or notes to show Players | 1–2 | 1 | 1–2 |

## Content rules

- **Encounters:** one file each; whatever it needs links to it. A Scene hosts several; more can be added later.
- **Fight size:** GM's description wins, difficulty shown. Otherwise D&D 2024 budget for party level and number, Moderate. Above High: marked "meant to be avoided". Party level kept in one campaign file.
- **Traps and puzzles:** described in Encounter text; GM plays them in Foundry. Nothing automated.
- **Creatures:** true size on map, numbers unchanged (`adr/0002`). Missing stat block: written from nearest published monster, saved to `creatures/bestiary.md`, shown at first check.
- **People:** each gets a published stat block at creation, under their own name.
- **Dialogue:** GM-only page per speaker (voice, wants, knows, hides, lines, reactions), plus pictures or notes for key moments. Claude writes picture prompts; GM makes pictures.
- **Items and shops:** published D&D item renamed for Underfoot; new only when nothing fits. Item Piles runs shops and loot.
- **Loot:** D&D 2024 treasure guidance in Underfoot money (`adr/0003`); description overrides; totals at first check. Windfalls only when asked or from a card.
- **Missions:** journal pages (`adr/0004`).
- **Token pictures:** stand-in fetched at once (people: built-in D&D art; creatures: freely licensed photo). GM's picture, added any time, replaces it on re-push. Push stops only when a token has no picture at all.
- **Fighting Threat cards** name their creatures; GM drags them from the sidebar.

## Folder

```
campaign/
  party level
  people/        named or travelling
  items/         travelling
  missions/
  scenes/<scene>/
    scene          overview, read-aloud, who is here and attitude
    map            finished pictures
    walls-lights
    locals         townsfolk, shop stock, loot, dialogue
    encounters/    one file each
```

A local who starts to matter moves to `people/`. Foundry gets matching sidebar folders.

## In Foundry

- Foundry 14, new Underfoot world, D&D 2024 rules. Built-in floors; Better Levels for hand fixes.
- Two add-ons of ours: `underfoot` (money, loot, Scene tools; `foundry-module/underfoot/`) and `underfoot-cards`. Item Piles needs its D&D 5e companion.
- Squares: 5 ft (10 mm real). No Scene size limit; push warns below 20 pixels per square.
- A prepared Scene plays from Foundry alone; Claude need not run.
- **Push** also re-pushes (`adr/0005`). **Reset** returns a Scene to its folder.
- **Bring party:** pick a way in; party placed, Scene shown to Players, read-aloud ready.
- **Start** (per Encounter): reveals its tokens, opens combat if a fight. No set spot: waits in sidebar.
- Marked creature dies: becomes a loot pile.
- Secrets use Foundry's normal hiding. Players can never reach Scene folders.

## Changing a Scene

GM asks Claude (or edits the folder), then pushes again. Example: townsfolk turn hostile and drop loot.

## Trials before building

1. **Done 2026-12-02.** Walls traced by eye from `RawMaps/kitchen.png` (13 walls) and `town.png` (11 walls, 6 doors, 1 light), checked by drawing them over the picture. Close enough for a nudge. Needs a top-down picture: `deck_f.png` and `splash` are side views. Fallback (GM marks picture) not needed.
2. Add-on writes floors; Better Levels reads them.
3. Add-on reads Scene folders without Players being able to.
4. Item Piles loot-on-death on 14.
5. Card add-on and creature loader on 14.
6. Timed full run.

## Later

- Reading Foundry's state back into the folder.
