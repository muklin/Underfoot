# Underfoot

Foundry 14 add-on for Underfoot's world and GM tools: money, a character for each Player, the Home scene, loot on death, hotspots.

## Hotspots

Clickable areas on any scene's picture. Players see only the picture until they hover; then the area glows and shows its name.

### Make one (Gamemaster)

1. Drawing tools: trace the area (polygon, rectangle or ellipse).
2. Select tool, right-click the drawing, press the **hand** button.
3. Fill in:

| Field | Does |
|---|---|
| Name | shown on hover |
| Click opens | a journal, journal page, scene or macro |
| Glow colour | colour of the glow |
| Cut-out picture | optional. A see-through picture cropped to the traced area's box; it lifts over the map on hover |
| Hover sound | optional |
| Revealed to Players | off until ticked |

The drawing is hidden from Players automatically.

### Reveal

Right-click the drawing and press the **moon** / **light bulb** button. You see unrevealed hotspots glow grey.

Revealing shares a linked journal with all Players (Observer). A linked page is shared alone: the journal's other pages stay as they were. Hiding the hotspot again does not take the journal back.

A linked scene or macro is not shared for you. You get a warning if Players cannot open it; share it with **Configure Ownership**.

### Anything else

- **Own behaviour:** link a macro. It receives `hotspot` (name, link and settings). Players need permission on the macro.
- **Other add-ons:** the hook `underfoot.hotspot(drawing, hotspot)` fires on every click.

### Limits

- Hotspots answer the pointer only with the token or map note tools selected.
- A hotspot covers any token under it. Map pins stay on top.
- Positions belong to the picture. A new picture with rooms moved means tracing again.
- Hidden means hidden on screen. Foundry sends the data to every Player's browser.

## Pitch vote

**Token tools** on the left, **Pitch vote** button (chart icon), for GM and Players.

GM:
1. **New Pitch**: a title and a few lines. They stay in your list until they win or you delete them.
2. Tick two or more. Tick **Open vote** if Players may see who picked what.
3. **Send to Players**. Their window opens by itself.
4. Watch the count; **Close vote**. On a tie, choose the winner.

The winner is announced in chat, moves to **Won earlier**, and is yours to build. Players: one vote each, changeable until closed.

A macro can open it: `game.modules.get('underfoot').api.pitchVote()`.

Limit: private and secret mean hidden on screen. Foundry sends the data to every Player's browser.

## GM Journal

The repo's `campaign/` folder as Foundry journals, in the journal folder **GM Journal**, hidden from Players.

**Journal** tab, **Sync GM Journal**. The first time, choose the `campaign` folder; later, allow access when asked. Run it before a session and after.

| Change | Result of the next sync |
|---|---|
| Edited in Foundry | written to the file |
| Edited the file | page updated |
| Both edited | the file wins; your Foundry text is saved as `<name>.conflict.md`, with its own page |
| New page in Foundry | new file. In a "Scene: …" journal it is an Encounter |
| New journal in the GM Journal folder | new folder |
| Deleted on one side | comes back. To delete, delete both |

Files starting `_` (templates) and pictures are not synced. Maps stay Foundry Scenes.

A macro can run it: `game.modules.get('underfoot').api.syncJournal()`.

## Tests

`node --test tools/journal.test.mjs tools/vote.test.mjs tools/hotspots.test.mjs tools/home.test.mjs tools/loot.test.mjs tools/players.test.mjs tools/money.test.mjs`
