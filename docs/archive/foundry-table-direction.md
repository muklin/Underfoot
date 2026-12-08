# Foundry Table direction

*History: an older direction, kept for reference. Current: `CONTEXT.md` and `docs/adr/`.*

Decided 2026-11-20 in a grilling session. Forked from Guild-Wars, then brought up to classic
v2.57.0 (classic `origin/main`, merge of `parallel-terrain`) by merging it into the fork. The
first cut was taken from tag `classic-v2.37.0` on the wrong branch, 20 versions behind. The
classic repo stays frozen so the original game can be reimagined later.

## Premise

A real table of 4-5 players meets weekly. Guild Wars is the layer between sessions.
Foundry VTT is where Encounters are played.

## Rejected options

- Simpler isometric or platformer game: no table to serve, drops the DM layer.
- Continue the original path: remains available in the classic repo.

## Decided design

### Loop

- Between sessions, each Player works asynchronously in Guild Wars: Patron actions,
  designing battlemaps, running and organising their Guild.
- On session night, one Player is Encounter Master for an Encounter in Foundry, on a
  map built in Guild Wars. Guild Wars is optional during the session.
- At session end, results sync back: who won, who died, items gained.

### Encounter triggers

- Going to a Site together.
- A Character on a Mission meets another Guild's Player, an NPC, a Threat or a Faction.
- Raiding a Shop protected by a Guild.
- Raiding a Guild's HQ.
- Attacking the leadership District.

### Clock

- One slow real-time Month. Length is a setting to tune, aimed at one session interval.
- Patron acts can be taken at any time. The Under Cover rule is dropped.
- Economy, Threat damage and Standing erosion tick weekly.
- A Month can be declared complete, or detected as complete when no action remains. The
  rest of the Month is then simulated at once.
- The first session of a new Month is a planning session: Guilds announce actions and
  Patrons compete for the right to run Encounters.

### Announcing actions

- Guilds announce actions, limited by how many Members they have.
- Actions are adjudicated through the Month.
- If an announced action is not run by an Encounter Master by Month end, a config table
  keyed by action kind and tier picks one outcome: succeed by default, roll against a DC,
  or roll over to the first Encounter of next Month.

### Encounter Master

- Players tender blind for an Encounter (Patron Tokens, Guild Tokens or Gold).
- The Player who asked for the Encounter picks the winner.
- The tender is a signal of eagerness. The Game pays a small fixed reward after the
  session is completed.
- A Player involved in the Encounter cannot be its Encounter Master.
- The owner Player runs all their own Members in the Encounter.
- The Encounter Master's session report is trusted in full.

### Maps

- Layout, walls and lights come from Guild Wars and stay seeded.
- An AI image pass paints the layout once. The image is stored with the save as an asset
  and not regenerated unless a Player asks.
- Reference quality: hand-painted battlemaps (Dark Maps style).

### Foundry bridge

- A Foundry module receives scenes, walls, lights, actors and items from the Guild Wars
  server, and posts end-of-session results back.
- An MCP server adds Encounter Master assist (NPCs, stat blocks, narration).
- The existing World/City picture link stays.

### Guild Wars itself

- Walking stays, for getting a feel for the world.
- Guild Wars combat code is removed. Hostile AI, Hotbar skills, Weapon Mastery and spell
  effects all go.

## Vocabulary changes

- New: Encounter Master, Session, planning session, Tender, real-time Month.
- Patron stays the being with no direct power. Encounter Master is the player role.
- Under Cover is removed.
- "Dungeon master" stays on the Avoid list, in favour of Encounter Master.
- Written into CONTEXT.md under "Table & Foundry" (done 2026-11-21).

## Repo changes done

- Project moved to the repo root. Unity project, `legacy/`, Unity docs and stale Copilot
  instructions removed.
- Removed: `resources/Models` building glbs (figures kept), `image/TODO`, TODO.md,
  NO_EFFECT.md, `docs/UML`, `docs/schemas` with its two tools, ADRs 0004, 0020 and 0022.
- Rules moved to `docs/rules/`, reference images to `docs/reference-images/`.
- Deploy workflow is manual-only.
- Merged classic v2.57.0 on branch `v2.57-merge` (Foundry link, Camp/Graveyard/Castle Sites,
  SRD sheets and spells, PHB 2024 content). Merge conflicts were only renames and deletions.
- Added on top: `server/engine/FoundryBattlemap.js` (scene, walls snapped to the 1.5 m grid,
  doors one square wide, lights), `FoundryActors.js` and `tools/importFighter.mjs` (random
  level 1 Fighter as an Actor owned by Player, with species and background).

- `foundry-module/gw-table/`: Foundry module. `/gw-end` (GM) opens an End Encounter dialog and saves
  a JournalEntry with flag `gw-table.report`. Install by copying the folder to
  `%LOCALAPPDATA%\FoundryVTT\Data\modules\gw-table`, then enable it in the world. Not yet tried in the
  Foundry client (dialog code is untested).
- `server/engine/FoundrySession.js` and `tools/sessionReports.mjs`: read the reports back over the
  server's own Foundry login, with a ledger of the ones taken (`saves/foundry-reports.json`).
  Round trip through the live world works. Reports do not change the game yet: how Members and items
  map to Actors is open. Scenes, walls, lights and Actors go the other way via the server, not the module.

- Savegame to Foundry World link and Player sync: `gameState.foundryWorld`, `FoundryLink.setExpectedWorld`,
  `FoundryUsers.js` (seated Players become users of that World, same name and password). Character sheet
  "Sync to Foundry" (`FoundryCharacter.js`, route `/api/guild/foundry-sync`): any class and level, species,
  background, feats, gear; items with no Foundry match are named in the reply (e.g. Great Helm, Boots).

## Known fallout

- Building glbs are gone but `worldConfig/buildingCatalogue.js` still lists them and
  `client/rendering/PlacementLayer.js` still tries to load them. A Placement whose model is
  missing is skipped with a console warning. Replace with parametric or remove the feature.
- Some code comments still cite the removed ADR 0020 (see ADR 0026).
- ADRs 0038 (the fork) and 0039 (painted maps are stored assets) are written. A combat-removal ADR waits on that decision.
- Git history is still about 280 MB because the removed glbs remain in it.

## Order of work

1. Prototype gate: one Site -> painted map -> Foundry scene with walls, judged against the
   reference maps. Do not build further until this looks acceptable.
2. Foundry module: send scene, walls, actors and items. Post results back.
3. Update CONTEXT.md with the new vocabulary. Write ADRs for the fork, persisted painted
4. Change Guild Wars combat code - to support only Minor, basic combat.  TBD (Ask more before implemented)

   1. maps, and removing combat code.
5. Real-time Month: weekly ticks, Month complete, planning session.
6. Announce actions, tender, Encounter Master, fallback table.
7. MCP assist for Encounter Masters.

## Open questions

- Real-time Month length and the exact weekly tick set.
- How many actions a Member count allows.
- How the Encounter Master is chosen when nobody tenders.
- How Members and items map to Foundry actors, and which rules content Foundry supplies.
- Where the AI image model runs, and its cost.
- Whether to rewrite history to drop the old glbs.
