# Underfoot

Foundry 14 add-on for Underfoot's world and GM tools: money, a character for each Player, the Home scene, loot on death, hotspots, Missions and the Schedule.

## Hotspots

Clickable areas on any scene's picture. Players see only the picture until they hover; then the area glows and shows its name.

### Make one (Gamemaster)

1. Drawing tools: trace the area (polygon, rectangle or ellipse).
2. Select tool, right-click the drawing, press the **hand** button.
3. Fill in:

| Field | Does |
|---|---|
| Name | shown on hover |
| Click opens | **Missions here**, or a journal, journal page, scene or macro |
| Glow colour | colour of the glow |
| Cut-out picture | optional. A see-through picture cropped to the traced area's box; it lifts over the map on hover |
| Hover sound | optional |
| Revealed to Players | off until ticked |

The drawing is hidden from Players automatically. You see its outline only with the **Drawing** tools; with other tools you see what Players see.

### Edit points

**Drawing tools**, **Select** tool, right-click the hotspot's outline, press the **polygon** button.

| Do | Result |
|---|---|
| Drag a large dot | moves that corner |
| Drag a small dot | adds a corner there |
| Right-click or Shift-click a large dot | removes it |
| **Done** or Esc | finishes |

Each change saves at once. Polygon outlines only.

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

## Missions and the Schedule

GM:
1. Make a hotspot, **Click opens: Missions here**, and reveal it. Its name is the place.
2. Click it, **New Mission here**: title, a few lines, **Players needed**, and its Encounters, one title per line, in play order. Players see each title only when it comes up.

Players click the hotspot and **Join** or **Leave**. A hotspot that opens a journal also brings up the Missions of that name, so it need not be set to **Missions here**. For you it always does, bottom left, even with none yet; Players get it only when there is one.

A Mission joins the Schedule when the first Player joins it. Players can only join one that is **Shown to Players**, at a revealed hotspot.

The **Schedule** is painted on the Home scene, bottom right; the first five lines show. A Player presses **Join** or **Leave** there. Clicking its heading (or the calendar icon in the token tools) opens its window, where you reorder. The Home map is fitted to the window as the scene loads.

In the window: It has two parts: **Confirmed** (all the Players needed) above **Pending** (still waiting). A Mission that gets its last Player joins the bottom of **Confirmed**. **▲ ▼** reorder within a part. One line for every Mission somebody has joined: its next Encounter only, with how many more Players it needs. When you mark it **Played**, the following Encounter joins at the end. A Mission with no Encounters listed is one line.

| Who | Can |
|---|---|
| GM | **▲ ▼** reschedule; **Played** removes a line; **Change** the Mission |
| Player in the Mission | **Leave Mission** |
| Other Players | **Join Mission**, or **Offer to run the foes** |

To hand over foes: select their tokens, press **Give selected foes to** the Player. **Take back** with the same tokens selected.

Nothing is locked: the GM can play a line that is short of Players. Level-ups stay by hand.

## New Random Encounter

For a group passing through. Click the place's hotspot, then **New Random Encounter** (bottom left). Needs the Underfoot Cards add-on. A window shows the three cards and a **Map** drop-down (default **Random**): **Play** makes the Encounter, **Add to hand** puts all three cards in your own hand, **Discard** puts them in the Discard. Closing the window changes nothing. The **Creatures** buttons make the Threat one step easier or harder, once each way: **−** about halves the creatures (not offered when none can be halved), **+** doubles them. The challenge line follows.

| It | How |
|---|---|
| Draws | three cards, seeded, suiting the place: a **Threat** (a creature or NPC) and a **Threat modifier** (a hazard or event) first, then a **Boon**: the Threat's Twin, else the modifier's Twin, else any that suits. Cards on the table do not move |
| Makes a map | a copy of one scene in the folder **Battlemaps**: one named for the place (`Kitchen`, `Kitchen 2`) or the wall map `Wallspace`, chosen by the turn; a Village keeps its own scene; else **Deck** |
| Adds foes | the Threat's creatures, as hidden tokens on the map. The modifier adds none: you decide in play whether it fires |
| Whispers | all three cards, as pictures, with who is in it, the modifier's rules and its creatures, if it fires: to you only, in chat |
| Schedules | The Threat's name at the top |

**Start it:** double-click its line on the Schedule (panel or window). It goes to the map, makes the combat, adds every character that has a Player and the foes, and opens the Combat tab. It does **not** roll initiative or start: you do that.

**End it:** press the combat's **End Combat** (the cross in the tracker header, even if you never started it). A dialog asks you to give the Boon (a drop-down of characters; the Players decide who) and to reward XP or Guild Points, per character: XP defaults to the foes' book XP shared out, Guild Points have no rule so you type them. **OK** gives them, removes the map (a Village's map is kept) and clears the Schedule line. Closing the dialog changes nothing.

Guild Points are kept on each character as a flag, `underfoot.guildPoints`.

Nothing is shown to Players until you show it.

## Pitch vote

**Token tools** on the left, **Pitch vote** button (chart icon), for GM and Players.

GM:
1. **New Pitch**: a title and a few lines. They stay in your list until they win or you delete them.
2. Tick two or more. Tick **Open vote** if Players may see who picked what.
3. **Send to Players**. Their window opens by itself.
4. It closes by itself when every connected Player has voted; **Close vote** closes it sooner. On a tie, choose the winner.

The winner is announced in chat, moves to **Won earlier**, and is yours to build. Players: one vote each, changeable until closed.

**Yes/No question:** at the bottom of the same window, type it and press **Ask Players**. Closes the same way; the result goes to chat.

A macro can open it: `game.modules.get('underfoot').api.pitchVote()`.

Limit: private and secret mean hidden on screen. Foundry sends the data to every Player's browser.

## GM Journal

The repo's `campaign/` folder as Foundry journals, in the journal folder **GM Journal**, hidden from Players.

**Journal** tab, **Sync GM Journal**. The first time, choose the `campaign` folder; later, allow access when asked. Run it before a session and after. It also copies `scenes/home/home.jpg` into Foundry and sets it as the Home map when it has changed.

| Change | Result of the next sync |
|---|---|
| Edited in Foundry | written to the file |
| Edited the file | page updated |
| Both edited | the file wins; your Foundry text is saved as `<name>.conflict.md`, with its own page |
| New page in Foundry | new file. In a "Scene: …" journal it is an Encounter |
| New journal in the GM Journal folder | new folder |
| Deleted on one side | comes back. To delete, delete both |

Each sync also writes `campaign/hotspots.md`: every hotspot by Scene and floor, whether Players see it, and what a click opens. One way only; edit hotspots in Foundry.

**A journal for each hotspot:** a sync gives every named hotspot with nothing linked a journal of that name, in the journal folder **Rooms**, and links it. It is what Players read about the place, synced to `campaign/rooms/`. Inside **Rooms** are **Upstairs**, **Ground**, **Basement** and **Garden**, matching `campaign/rooms/` subfolders. Drag a journal to change its Level; a new one waits in **Rooms** until you do. It starts hidden.

**Share Rooms** and **Hide Rooms**, on the Journal tab, show or hide every journal in the **Rooms** folders; other journals are not touched. Press it again after a sync makes new ones. One at a time: **Configure Ownership**.

**Pictures:** one pasted into a file, saved beside it, is copied into Foundry (`underfoot/pictures/`) by the sync and shown on the page. Pictures are not copied back.

Files starting `_` (templates) are not synced. Maps stay Foundry Scenes.

A macro can run it: `game.modules.get('underfoot').api.syncJournal()`.

## Tests

`node --test tools/journal.test.mjs tools/vote.test.mjs tools/missions.test.mjs tools/hotspots.test.mjs tools/home.test.mjs tools/loot.test.mjs tools/players.test.mjs tools/money.test.mjs`
