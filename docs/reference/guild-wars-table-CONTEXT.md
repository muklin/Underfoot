# Guild Wars Web — General

A collaborative city-building and guild-competition game. The web app manages setup (terrain, city, streets, guilds) and the live game loop (round phases, actions, factions, resources). This context covers the full server-and-client system.

**See also:**
- [CONTEXT_WorldTerrain.md](CONTEXT_WorldTerrain.md) — World terrain, districts, streets, blocks, plots (all spatial concepts)
- [CONTEXT_BuildingsRoofs.md](CONTEXT_BuildingsRoofs.md) — Parametric buildings, roofs
- [CONTEXT_PhasesEntitiesCards.md](CONTEXT_PhasesEntitiesCards.md) — Setup/game phases, guilds, factions, cards
- [CONTEXT_ResourcesServices.md](CONTEXT_ResourcesServices.md) — Gold, Labour, and other resources

## Language

### Multiplayer & Turns

**Player**:
A human participant in a game. A player controls exactly one Guild.
_Avoid_: user, client

**Guild Player**:
The role a Player is in by default — inherits and grows a Guild through first-person exploration (Walk Mode).
_Avoid_: player (ambiguous with the seat-level Player), explorer

**Patron**:
The supreme being or external power that wants a Player's Guild to succeed but has no direct power over the world's reality. Each Player has one. Its kind is open: a **God** is one kind of Patron; others include an otherworldly or eldritch being. Owns the Player's **Patron Tokens**. Starts as an unnamed presence; becoming named is optional, and a Player can play and win without ever naming theirs.
_Avoid_: game master, admin, world editor, dungeon master

**Shrine**:
A street prop (a wayside niche, a sun disc, a small altar) where a player prays, to their own Patron: every shrine serves every Patron. Pressing E facing one is a prayer, and praying makes the shrine the praying Guild's. Each shrine keeps how long each Guild has held it this Week, and at the Week's end the Guild that held it longest is paid a Patron Point for it (shared/shrines.js). The City is allowed seven shrines for each Player seated in it, shared out by a hash of each spot that rolled one (shrineSlots.js); a Village's are not counted. A held shrine also has a **reach**: 15 m for each Day its Guild has held it without a break (shared/shrineDomain.js). Reaches never overlap — where two meet, the ground goes to the shrine whose edge is nearer (additively weighted Voronoi), so a lone one is a circle. At each dawn every District's Dominance loses 5, then gains 10 × the share of the District the Guild's reaches cover. A Guild finds a shrine by walking near it. The Patron's shrine view (Tab in the Patron’s view) draws found shrines as purple diamonds (solid held, hashed not) and the reaches over the ground (filled own, hashed rival). Not the shrine among a temple's furniture, which is only furniture (catalogue id `shrine`; the street one is `streetShrine`).
_Avoid_: altar, chapel

**Patron Rite**:
The one-time act by which a Player names and crafts their Patron, revealing its kind. Costs a Patron Token but is not bound by **Under Cover** — it can be done at any hour. Performed from a District's Faction window, for any District the Player's Guild has discovered, and the District's type decides the kind revealed: Religious — *Worship God* (a God); Magical — *Study Entity* (an eldritch or otherworldly being); Leadership — *Found Ideology* (a creed); Military — *Honor the Fallen* (an Ancestor or legendary champion); Market — *Strike a Bargain* (a Broker or Fortune, a dealmaker spirit); Industry — *Kindle the Forge* (a Forge-spirit or Machine); Entertainment — *Spin a Legend* (a Muse, Trickster or myth). Residential has no rite. Once performed, never again. The Rite's text tells the Player what it unlocks: its Domains shape the pool of additional **Ambitions** they may afterwards buy.
_Avoid_: naming ritual, baptism

**Patron Mode**:
The birdseye view a Player steps into to look over the shared world and act through their Patron on terrain, districts, threats and resource definitions. Not a separate NPC or seat. Entered and left with **M**, by any Player at any time — Tokens are spent on the acts taken there, not on entering; the character stays standing where they were, so leaving the view returns to exactly that spot.
_Avoid_: ISO view (the camera is perspective, not isometric), Patron role, Patron view

**Game Mode**:
What a New Game is started as, kept in the save (`shared/gameMode.js`): Normal (50/50, 10% pre-created), **Guild only**, Sandbox (not built), or Custom, which shows the two dials. **Patron / Guild** (default 50/50) sets the rate of each side's rewards and work: Patron Tokens and Patron-side Missions (define, discover, trade, put to work) scale by (100 - Guild%) / 50, Guild Tokens and Guild-side Missions by Guild% / 50. At 100% Guild the Patron is never met: no Patron Tokens or Introduction, no Patron Rite, only Guild-side Missions, and the Patron's view is open for the Guild's own acts. **Pre-created** (default 10) is how much of the world is defined at the start: 10 is the starting Resources and Residential District; from 20 a Leadership District; then the Terrain and Districts set grow to half at 50 (about 25 Commodities, 7 Villages, 9 Sites) and all at 100 (50, 15, 18, Sites over every 5 CR band). What is made is discovered by the Player in the same share. Made through the game's own routes with Tokens and the hour waived (`server/engine/PreCreate.js`), in the background behind the loading veil. A pre-made Site (`premade`) is lived in only by what the strongest Guild could meet, so Threats arrive in it as the Guild grows.
_Avoid_: difficulty, preset

**Seat**:
A player's claimed place in a game — a name plus a server-issued Seat key. Created by joining a host's server; one game has a fixed set of seats.
_Avoid_: account, slot (a **Session** is the weekly table meeting, not a login)

**Seat key**:
The per-seat credential a client attaches to every request so the server knows which player is acting. Deliberately *not* called a "token".
_Avoid_: token (reserved for the game Token economy), session id, auth token

**Initiative**:
The server-fixed turn order, set by an in-app d20 roll per seat, that drives whose turn it is during the Setup sub-phases.
_Avoid_: turn order, play order

**Reversed Initiative**:
Initiative walked back-to-front. District Setup proceeds in Reversed Initiative; Terrain Setup and Guild Creation proceed in forward Initiative.
_Avoid_: reverse order

**Token**:
A per-player game counter spent during play. Distinct from a Seat key (which is the auth credential). Three flat kinds, no umbrella categories (collapsed from an earlier two-tier Guild Player Token/Patron Token split — see [Real-time month ticker](../.scratch/inside-out-pivot/issues/12-realtime-month-ticker.md)):

**Guild Token**:
A Token held by a Guild, spent on either purchasing a Guild Trait or levelling up/promoting a Character — one fungible pool (formerly split into a separate Guild Token/Character Token pair).

**Patron Token**:
A Token held by a Player's Patron — not by their Guild, and banked without limit. Gates taking an act of the Patron (see [Patron action gating](../.scratch/inside-out-pivot/issues/01-patron-action-gating.md)). Formerly named Round Token; renamed once "Round" was retired as the live-play cadence unit in favor of Month.
_Avoid_: Round Token, seat key, credential

**Ambition**:
A win-condition card a Guild holds; fulfilling one wins the game. A Guild chooses its first from a small fixed generic set when it is founded. Once its Patron Rite has fixed the Patron's Domains, it may choose an additional one drawn from a pool the Domains shape.

**Patron Introduction**:
The first nightfall after the Player has earned a Patron Token, when the Patron makes itself known: it grants 2 more Patron Tokens, the Guild and Patron Token counters first appear on screen, and Tokens become spendable. It explains how the Patron can act. Before then a Player starts with none, Missions can already be accepted, and Tokens of either kind can be earned but are banked unseen and cannot be spent.
_Avoid_: tutorial, onboarding

**Under Cover** (Patron acts):
Being removed: under the table direction Patron acts can be taken at any time. The rule is still in the code until the real-time Month is built. A Patron Token can be spent on an act only under cover. At night, anywhere; and by day in Extreme Weather, anywhere an act has a place. Otherwise by day, only where no NPC can see — outside the City and Villages. An act with no place on the map (Define Foreign Power, Add Trade Route) can only be taken at night. The Patron Rite is exempt: it can be done at any hour. So are defining a Resource and putting a District or Village to work.
_Avoid_: witness check, stealth

**Veto Token**:
A Token held by a Player's Patron that vetoes another player's declaration. No longer nested under a Round/Patron Token umbrella — a flat, independent Token kind. SHELVED for now: not shown, not spent and not offered, until it is brought back.
_Avoid_: seat key, credential

**Lobby**:
The pre-Setup state where seats gather and Initiative is rolled before Terrain Setup begins.
_Avoid_: waiting room, staging

### Table & Foundry

The game is played by a real table of 4-5 Players who meet weekly. Guild Wars is the layer between sessions; Foundry VTT is where Encounters are played (`docs/plans/foundry-table-direction.md`, ADR 0038). These terms are decided; the code for most of them is not built yet.

**Session**:
One weekly meeting of the table, in Foundry. Not a login or a Seat. One Session plays one or more **Encounters**. At its end the **Encounter Master** reports the results, and they sync back into the game.
_Avoid_: game night, meetup

**Planning session**:
The first Session of a new Month. Guilds announce actions and Patrons compete, by **Tender**, for the right to run Encounters.
_Avoid_: kickoff

**Encounter**:
A fight or scene played in Foundry on a map built in Guild Wars. Triggered by going to a Site together; a Character on a Mission meeting another Guild's Player, an NPC, a Threat or a Faction; raiding a Shop a Guild protects; raiding a Guild's HQ; or attacking the leadership District.

**Encounter Master**:
The Player who runs one Encounter in Foundry. Chosen by **Tender**, and never a Player involved in that Encounter. Runs the Encounter's NPCs and hostiles; each owner Player runs their own Members. Their end-of-Session report is trusted in full.
_Avoid_: dungeon master, game master, DM

**Tender**:
A blind offer of Patron Tokens, Guild Tokens or Gold to be Encounter Master. A signal of eagerness only. The Player who asked for the Encounter picks the winner. The Game pays the Encounter Master a small fixed reward once the Session is completed.
_Avoid_: bid, auction

**Announced action**:
An action a Guild declares at the planning session, limited by how many Members it has. Adjudicated through the Month. If no Encounter Master runs it by Month end, a config table keyed by action kind and tier picks one outcome: succeed by default, roll against a DC, or roll over to the first Encounter of next Month.

**Real-time Month**:
The Month as one slow stretch of real time, its length a setting aimed at one Session interval. Patron acts can be taken at any time. Economy, Threat damage and Standing erosion tick weekly. A Month ends when declared complete, or when no action remains; the rest is then simulated at once. Replaces the Month made of game Days for live play. (The Day/Week/Month calendar of Walk Mode is unchanged until this is built.)

**Foundry World link**:
A Savegame is linked to one Foundry World (`gameState.foundryWorld`, kept in the save), set when the game is made, from the World running then, or by the first "Sync to Foundry". While linked, every connection to Foundry refuses a different World. Every Player seated in the game is a Player of that World: same name, same password, written where the password is known (register and login). A character sheet's **Sync to Foundry** makes the character an Actor there, or updates the one an earlier sync made, owned by the Player whose Guild they are in. The Foundry Gamemaster, Assistants and the link's own user are never changed.

**Battlemap**:
The picture and Foundry Scene of a Site: its layout, walls and lights come from Guild Wars and stay seeded; an AI image pass paints the layout once, and the picture is stored with the save and not regenerated unless a Player asks. One grid square is 1.5 m (5 ft) and 80 px. Walls lie on the grid; a door or gate is exactly one square.
_Avoid_: map (ambiguous with the minimap and World map), scene (that is the Foundry document)

### Walk Mode

**Avatar**:
The player's walking figure in Walk Mode — body, head, position, and heading. Rendered in WalkMode.js and CharacterSheet.js (which still use internal names like `_char`/`characterPosition` — not renamed by the minimap feature that introduced this term).
_Avoid_: character (reserved for a Guild's Character entity — Guild Leader, Guild Second, Squad members), player model

**Walk surface**:
Anything the Avatar can stand on: the terrain, a floor slab, a stair tread, a walkable roof slope. A plane rather than a flat height, so a pitched roof and sloping ground are the same kind of thing as a floorboard.
_Avoid_: floor (a floor is one kind of walk surface), ground, collision mesh

**Surface in reach**:
The rule that decides which Walk surface the Avatar is standing on: the HIGHEST one within reach of the height they are already at — a step up above, a short drop below.

The lower bound is the point of it. Taking the highest surface outright stands somebody in the street on a first-floor bedroom, and an upper bound alone cannot express a Cellar, whose floor has the street above it. Bounding both ends means the only surfaces that exist are the ones the Avatar could actually reach, so from a Cellar the street is simply not a candidate. Highest in reach rather than nearest in reach, because a stair tread must beat the ground beneath it or nothing is ever climbed.

The Avatar holds no storey number; where they are is read from where they are. See ADR-0028.
_Avoid_: nearest surface (it is the highest in reach, not the nearest), storey index, level tracking, floor number

**Anchor**:
A HANDHOLD: a window sill, the lintel over it, the ledge at the head of a storey’s wall, an eave, a ladder rung, the top of a fence too high to vault. A climber HANGS from one — they are not standing on it, which is why Stamina drains the whole time and why running out is a Fall rather than a stop. The things a character STANDS on are ordinary Walk surfaces and the walking code owns them; reaching one is what ends a climb.

Ledges run the full width of a wall, so a hold is placed every bay along one rather than once per wall. One per wall left a single column of holds up the middle of each house, and that column was the only route up it.

Whether a wall can be climbed is only ever whether its Anchors are within REACH of each other and each one's ==Anchor Difficulty== is within the climber's Dexterity — never what the wall is made of, so a smooth stone flank with windows is as climbable as a timber one. A blank wall has no Anchors of its own, but its joints are holds for the strongest and nimblest: a ladder of them, the first just off the ground and the rest 2.6 m apart, needing Strength 16 to bridge and Dexterity 16 to keep — the same as a City Wall's cracks. Every wall can be climbed by someone good enough.
_Avoid_: handhold, grip, climb point, ledge (a ledge is one kind of anchor)

**Reach**:
How far a climber can bridge between Anchors, set by STRENGTH: 1.3 m at 8, 3.0 m at 18. A storey is 2.39 m, so this is the line between a character who can pull past a blank storey on its crossbeams alone and one who needs the short hops — window, ledge, window, ledge, roof. That difference is the mechanic; the numbers exist to draw it.

Measured on a District of real buildings: at Strength 8, 114 walls can be started and 106 of them reach a roof; at 18, every one of 1,408 can. Between 11 and 17 nothing new opens up, because the next gap on a blank wall is a whole storey.
_Avoid_: range, span, arm length

**Anchor Difficulty**:
How hard an Anchor is to hold, set per Anchor: a ladder rung is easy, a crack in a ==City Wall== is hard. DEXTERITY decides which Anchors a climber can hold, as STRENGTH (==Reach==) decides which they can get to. It is a minimum Dexterity score, not a roll: below it the Anchor is as good as not there, so a climber can read a wall and know whether they can get up it. Rung 3, fence 6, window sill or lintel 8, ledge 10, ivy 10, eave 14, City Wall crack 16. So roofs are reached by climbing only at Dexterity 14 and up; everyone else goes up a ladder, whose top counts as a rung however it meets the eave.
_Avoid_: ledge difficulty, grip difficulty, hold difficulty

**Climb**:
Moving from one Anchor to the next, forward for the one above and back for the one below, each for as long as the key is held — so a ladder is gone up by holding W rather than pressed once a rung. Neither key ever lets go: a climber pressing ‘down’ with nothing below is asking to descend, not to drop, and they cannot see that there is nothing there. Letting go is its own deliberate action.

Speed is DEXTERITY, as a share of the character’s own walking pace: half of it at 18, a quarter at 8. Getting over an eave is 1.5x slower again, and is allowed a bigger pull-up than a stride, because the roof climbs away from its own edge and the haul is up and then OVER.

While on a wall the Avatar’s Stamina drains continuously, moving or not, and running out means an immediate Fall. It stops on reaching ground, a floor, a ledge, a walkable roof, or the far side of a fence.
_Avoid_: climbing mode, scaling, free climb (rejected — there is no free movement across a wall face)

**Fall**:
What happens when the Avatar leaves a Walk surface with nothing within stepping distance below — walking into a Stairwell, off a roof eave, out of an upper window, or being winded off a wall. Costs no hit points for the first 3 m and 1d6 for every 3 m above that, seeded like every other roll. The same share of the character's maximum hit points that the damage took is then subtracted from the Stamina bar, so a bad fall can wind an already-tired character; being winded leaves them unable to act for 2 seconds and walking at half pace until their Stamina recovers.
_Avoid_: drop, plummet, gravity

**Darkvision**:
A race's sight in the dark, as the D&D SRD has it: out to its range (60 feet, for Dwarves, Elves, Gnomes and Half-Orcs), a character sees as if the dark were dim light, and no torch is needed. Where it is too dark to see at all they see in grey; where there is some colour to be seen it is lightened and kept. Humans and Halflings have none. What is already lit, by a torch or the sun, is seen as it is, in colour; beyond the range, nothing changes. It shows only where it is actually dark: by day outdoors nothing changes, and it fades in with the night; underground it is always at work.
_Avoid_: night vision, infravision

**Slip**:
Sliding down a roof slope steeper than a character can keep their footing on, ending at the eave and then a Fall. A roof slope is a real walk surface carrying a gradient, so a shallow one is stood on and a steep one is not.

The threshold is DEXTERITY, as an angle: 30 degrees at 8, rising 5.5 a point to a cap of 70. A gable roof's lower lip is 45 degrees and its upper pitch 60, so over 10 holds the lip, 14 and over holds the pitch, and 10 or under is shed by every roof in the city. The surface carries its own gradient and the walker decides — whether a slope can be stood on is a fact about the character, not about the roof.
_Avoid_: slide, tumble

### Saves & Sessions

**Title Screen**:
The screen shown on launch, before any game exists, offering Resume, New Game, and Load Game. Distinct from the Lobby, which is a state *within* an already-created game where Seats gather and Initiative is rolled — the Title Screen precedes the existence of a game at all.
_Avoid_: main menu, start screen, splash screen, lobby

**Save**:
One named, persisted game, held in its own file. Every New Game mints its own Save, named for the moment it was created; Saves are never shared or overwritten between games. Supersedes the retired single rolling `autosave` file, which could only ever hold one game at a time.
_Avoid_: save slot, autosave, savegame (the bare default name, not the concept)

**Resume**:
The Title Screen action that opens the most recently saved Save outright, without the player picking one from a list. Defined purely by save recency — it carries no notion of a "current" or "active" game of its own.
_Avoid_: continue, quick load, last game

### Figures

**Figure**:
Any person-shaped body drawn in the world: an Avatar, a townsperson, a mission NPC, a Threat's follower. Its look comes from a race or trade preset and a seeded individual variation, never from the person's stats.
_Avoid_: model, character model, sprite

**Base Body**:
The one authored, smoothly skinned body every humanoid Figure is drawn from. A Figure differs from it by proportion, Shape Keys and colour, not by a different body.
_Avoid_: template mesh, default mesh

**Base Head**:
An authored head for one race family, set on the Base Body. A race family with a muzzle or a different skull has its own Base Head rather than a stretched human one.
_Avoid_: face mesh

**Shape Key**:
A named, authored deformation of a Base Body or Base Head (weight, muscle, belly, brow, jaw, nose) with a strength from nothing to full. The seed chooses each strength, so the same seed always makes the same individual.
_Avoid_: morph, blend shape, slider

**Measurement Marker**:
A point authored into a Base Body that says how wide its shoulders are, how deep its chest, how thick its limbs. Armour, robes, helmets and shields are sized from these, so they fit whatever the body is.
_Avoid_: anchor, socket

## Design Principles

Two invariants hold at all times, everywhere in the codebase. Neither is a feature to be
weighed against others — code that breaks either is wrong, however convenient.

**The Groundplane is always manifold**: every mutation leaves the Groundplane a single
contiguous tessellation with no holes, no overlaps and no pinch points. New Surfaces come
into being only by Cutting an existing one, which keeps this true by construction rather
than by repair. Every mutation registers with the manifold audit, and ships a test that
asserts the audit comes back clean. See the Groundplane section of
[CONTEXT_WorldTerrain.md](CONTEXT_WorldTerrain.md).

**Randomness is always seeded**: every random choice, on the client as much as the server,
derives from an explicit seed carried in the game state. `Math.random()` is never called —
not in generation, not in rendering, not in a debug aid. Two clients holding the same save
must derive byte-identical worlds and see identical output; anything unseeded silently
breaks that, and breaks it in a way that only shows up in multiplayer. Where a value has
no natural seed, derive it from something already shared and stable, such as an entity id.

## UI Rules

**Click blocking**: Every floating panel, window, or fixed UI element must stop both `click` and `mousedown` from reaching the 3-D map beneath it. Add `el.addEventListener('click', (e) => e.stopPropagation())` and `el.addEventListener('mousedown', (e) => e.stopPropagation())` at the root element of every UI surface.

**Drag-then-click pass-through**: When a draggable window is released after being dragged, the browser synthesises a `click` event at the release position, which can hit the map. Fix: track `didDrag` in the drag handler; on `mouseup`, if `didDrag` is true register a one-shot capture-phase click handler (`document.addEventListener('click', fn, true)`) that calls `e.stopPropagation()` and immediately removes itself.

**Map acts live in the right-click menu**: every act the Patron takes on the ground — founding the Guild, defining a District or Terrain, saying what it produces, marking a waypoint — is reached by right-clicking that ground (`MapContextMenu`, built in main.js's `mapMenuItems`). Left-clicking the map never acts. An act that is not possible on the ground under the cursor stays on the menu, disabled, with the reason as its tooltip, rather than being left out. Panels and dialogs are opened BY the menu; they never carry an entry point of their own.

**Full-screen modal input blocking**: When a full-screen blocking modal (e.g. the system/menu dialogue) is open, call `renderer.cameraController.setEnabled(false)` to disable WASD, mouse-wheel zoom, and middle-click pan in addition to stopping click/mousedown propagation. Re-enable with `setEnabled(true)` when the modal closes. The action panel (bottom-right, hosts Done and future action buttons) follows the same click-blocking rule and should always be a panel element, never a bare floating button.

### Weather

**Weather**:
What the sky is doing: each Weather Kind at its own Weather Intensity, all at once, with Cloud Cover alongside them, the same for every Player at the same moment. Seeded and driven by the game clock, never random. Its one effect on play is sight: fog and heavy falling weather shorten how far anyone can see, and a character's Wisdom lets them see further through it. It never cuts: every change, from one Spell to the next or at a Biome change, is faded into. Foul weather tends toward none, and a clear sky has clouds of its own. Seen by a character outdoors on foot and from the Patron's view, where it never hides the ground; not indoors, not in a Site, not on the minimap.
_Avoid_: climate (that is the Biome), season

**Extreme Weather**:
Weather in which any one Weather Kind is at Extreme Intensity. By day it is cover for a Patron act that has a place, as night is (see Under Cover).
_Avoid_: storm, bad weather

**Weather Kind**:
Rain, Hail, Snow, Dust or Fog. Each is its own Intensity and they do not exclude one another: Heavy Fog with Light Rain is ordinary. Dust alone is exclusive: while any of it is in effect, Rain, Hail, Snow and Fog are not shown. It is rare outside a hot and arid Biome. The chance of each, and how it moves from one Spell to the next, depends on the Biome (worldConfig/WeatherConfig.js).
_Avoid_: condition, effect

**Weather Intensity**:
How much of a Weather Kind there is: None, Light, Medium or Extreme, the same for every Kind. None is not there at all.
_Avoid_: strength, severity

**Weather Step**:
How a Weather Kind's Intensity moves at the start of a Spell, read from its State Map: from the Intensity it has, a percentage chance toward each Intensity, itself included.
_Avoid_: transition, change

**State Map**:
For one Weather Kind in one Biome, a table of percentages: for every Intensity it may be at, the chance of being at each Intensity in the next Spell. Every Kind has its own, and so does Cloud Cover, all in worldConfig/WeatherConfig.js.
_Avoid_: transition matrix, weights

**Spell**:
A stretch of between a quarter of a Day and a whole Day over which one Weather holds. At its start each Kind takes a Weather Step from the Spell before. A world's first Spell is clear: every Kind None and no cloud.
_Avoid_: period, round

**Forecast**:
The Spells already rolled but not yet begun: always at least two Days of them, so that a Guild can one day be told what is coming. A change of Biome voids all of it, and the Spell in effect too: everything is rolled afresh, and a Player sees the new Weather at once. Whatever was predicted before is null and void.
_Avoid_: prediction, outlook

**Fog**:
A Weather Kind drawn as the world's ordinary distance fog, made thicker so it closes in nearer.

**Cloud Cover**:
How much of the sky is cloud: None, Light or Heavy. Rolled each Spell from its own State Map, then raised to what is falling asks for: Light Intensity needs at least Light cover, Medium or Extreme need Heavy. Fog asks for none.
_Avoid_: overcast, sky

## Rendering Rules

**Ground plane at Y = 0, no layering**: Every polygon that sits on the ground plane (terrain plots, city block plots, streets, squares, city block fills) is rendered at exactly `GROUND_Y = 0`. There are no fudge-factor offsets (e.g. +0.002 or −0.001). The ground is a set of perfectly abutting polygons where every (X, Z) point is covered by exactly one polygon — no z-fighting, no layering. Do NOT introduce Y-offset hacks to resolve z-fighting; instead ensure non-overlapping geometry is generated at the data level. (The **Y = 0** clause is provisional pending the per-point z-height feature, ADR 0021; the **perfect-abutment / exactly-one-polygon-per-(X,Z)** clause is permanent and is what the Groundplane contiguity bug fixes restore.)

**World coordinates centred on the origin**: The world spans −WORLD_SIZE/2 … +WORLD_SIZE/2 on both plan axes, so its centre is (0, 0). The retired world generation spanned 0 … WORLD_SIZE with its centre at (WORLD_SIZE/2, WORLD_SIZE/2), so anything revived from `legacy/` must have its centre and bounds re-based. A Point's `x`/`y` are plan coordinates and its `z` is HEIGHT; three.js takes these as `(x, z, y)`, since three's Y axis is up.
