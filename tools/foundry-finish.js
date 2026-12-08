// Written by tools/foundry-creatures.mjs. Paste into a script macro and run as Gamemaster.
const SIDE = {
  "Mosquito": "Natural",
  "White-footed House Ant": "Natural",
  "Earwig": "Natural",
  "Cleg": "Natural",
  "House Hopper": "Natural",
  "Pantry Moth Cloud": "Natural",
  "Grass Grub": "Natural",
  "Pseudoscorpion": "Natural",
  "Southern Ant": "Natural",
  "Crab Spider": "Natural",
  "Common Wasp": "Natural",
  "Spiderling Hatch": "Natural",
  "Banded Tunnelweb": "Natural",
  "Silverfish": "Natural",
  "Grey House Spider": "Natural",
  "Wolf Spider": "Natural",
  "Argentine Ant Column": "Natural",
  "Garden Orb Weaver": "Natural",
  "Devil's Coach Horse": "Natural",
  "Slater": "Natural",
  "House Borer Grub": "Natural",
  "Cat Flea": "Natural",
  "Bluebottle": "Natural",
  "Carpet Beetle Grub": "Natural",
  "Harvestman": "Natural",
  "Bed Bug": "Natural",
  "Brandling Worm": "Natural",
  "Cellar Spider": "Natural",
  "Rat Pinky": "Natural",
  "Millipede": "Natural",
  "Garden Slug": "Natural",
  "Spitting Spider": "Natural",
  "Gisborne Cockroach": "Natural",
  "Garden Snail": "Natural",
  "Darwin's Ant Queen": "Natural",
  "House Centipede": "Natural",
  "Weanling Rat": "Natural",
  "Young Rat": "Natural",
  "Cave Wētā": "Natural",
  "Ground Wētā": "Natural",
  "Young Tree Wētā": "Natural",
  "Tree Wētā": "Natural",
  "Big-headed Tree Wētā": "Natural",
  "Cook Strait Giant Wētā": "Natural",
  "Sweat Bee": "Natural",
  "Masked Bee": "Natural",
  "Ground Bee": "Natural",
  "Honey Bee": "Natural",
  "Honey Bee Swarm": "Natural",
  "Bumblebee": "Natural",
  "Grain Weevil Swarm": "Natural",
  "Female Giraffe Weevil": "Natural",
  "Male Giraffe Weevil": "Natural",
  "Green Cicada": "Natural",
  "Chorus Cicada": "Natural",
  "Huhu Grub": "Natural",
  "Huhu Beetle": "Natural",
  "Pūriri Caterpillar": "Natural",
  "Pūriri Moth": "Natural",
  "Velvet Worm": "Natural",
  "Glowworm": "Natural",
  "White-tail Spider": "Natural",
  "Young Gecko": "Natural",
  "Raukawa Gecko": "Natural",
  "Wellington Green Gecko": "Natural",
  "Mouse Pup": "Natural",
  "Young Mouse": "Natural",
  "House Mouse": "Natural",
  "Old Buck Mouse": "Natural",
  "Rifleman": "Natural",
  "Grey Warbler": "Natural",
  "Silvereye": "Natural",
  "Fantail": "Natural",
  "House Sparrow": "Natural",
  "Dust Mephit": "Unnatural",
  "Ice Mephit": "Unnatural",
  "Magma Mephit": "Unnatural",
  "Steam Mephit": "Unnatural",
  "Mud Mephit": "Unnatural",
  "Smoke Mephit": "Unnatural",
  "Fat Cell Golem": "Unnatural",
  "Lint Golem": "Unnatural",
  "Button Golem": "Unnatural",
  "Husk Walker": "Unnatural",
  "Match Sprat": "Unnatural",
  "Night Wisp": "Unnatural",
  "Scum Ooze": "Unnatural",
  "Lolly Cube": "Unnatural",
  "Grease Pudding": "Unnatural",
  "Creeping Mould": "Unnatural",
  "Walking Purse": "Unnatural",
  "Compost Heap": "Unnatural",
  "The Southerly": "Unnatural",
  "Seed-fluff Sprite": "Unnatural",
  "Speaker Imp": "Unnatural",
  "Loose Needle": "Unnatural",
  "Doll's Sock": "Unnatural",
  "Thimble Warden": "Unnatural",
  "Sugar Lump Mimic": "Unnatural",
  "Peg Doll": "Unnatural",
  "Clipping Swarm": "Unnatural",
  "Under-bed Shadow": "Unnatural",
  "Crust Bug": "Unnatural",
  "Shrieker Mould": "Unnatural",
  "Brown Mould": "Unnatural",
  "Yellow Mould": "Unnatural",
  "Green Slime": "Unnatural",
  "Flytrap Seedling": "Unnatural",
  "Venus Flytrap": "Unnatural",
  "Great Flytrap": "Unnatural",
  "Bladderwort": "Unnatural",
  "Spider Plant": "Unnatural",
  "Sundew": "Unnatural",
  "Bush Lawyer": "Unnatural",
  "Ongaonga": "Unnatural",
  "Pitcher Plant": "Unnatural"
}
const SQUARES = {
  "Brandling Worm": 6,
  "Rat Pinky": 5,
  "Garden Snail": 5,
  "Weanling Rat": 8,
  "Young Rat": 15,
  "Tree Wētā": 5,
  "Big-headed Tree Wētā": 7,
  "Cook Strait Giant Wētā": 7,
  "Female Giraffe Weevil": 5,
  "Male Giraffe Weevil": 9,
  "Huhu Grub": 7,
  "Huhu Beetle": 5,
  "Pūriri Caterpillar": 8,
  "Pūriri Moth": 5,
  "Velvet Worm": 5,
  "Raukawa Gecko": 7,
  "Wellington Green Gecko": 8,
  "Young Mouse": 6,
  "House Mouse": 8,
  "Old Buck Mouse": 10,
  "Rifleman": 7,
  "Grey Warbler": 7,
  "Silvereye": 9,
  "Fantail": 8,
  "House Sparrow": 11,
  "Great Flytrap": 5,
  "Bush Lawyer": 6,
  "Ongaonga": 7,
  "Pitcher Plant": 8
}
const ART = {
  "Dust Mephit": "systems/dnd5e/tokens/elemental/DustMephit.webp",
  "Ice Mephit": "systems/dnd5e/tokens/elemental/IceMephit.webp",
  "Magma Mephit": "systems/dnd5e/tokens/elemental/MagmaMephit.webp",
  "Steam Mephit": "systems/dnd5e/tokens/elemental/SteamMephit.webp",
  "Mud Mephit": "systems/dnd5e/tokens/elemental/MudMephit.webp",
  "Smoke Mephit": "systems/dnd5e/tokens/elemental/SmokeMephit.webp",
  "Fat Cell Golem": "underfoot/creatures/token/fat-cell-golem.webp",
  "Lint Golem": "underfoot/creatures/token/lint-golem.webp",
  "Button Golem": "underfoot/creatures/token/button-golem.webp",
  "Husk Walker": "underfoot/creatures/token/husk-walker.webp",
  "Match Sprat": "underfoot/creatures/token/match-sprat.webp",
  "Night Wisp": "systems/dnd5e/tokens/undead/WilloWisp.webp",
  "Scum Ooze": "systems/dnd5e/tokens/ooze/GrayOoze.webp",
  "Lolly Cube": "systems/dnd5e/tokens/ooze/GelatinousCube.webp",
  "Grease Pudding": "systems/dnd5e/tokens/ooze/BlackPudding.webp",
  "Creeping Mould": "underfoot/creatures/token/creeping-mould.webp",
  "Walking Purse": "underfoot/creatures/token/walking-purse.webp",
  "Compost Heap": "systems/dnd5e/tokens/plant/ShamblingMound.webp",
  "The Southerly": "systems/dnd5e/tokens/elemental/WindElemental.webp",
  "Seed-fluff Sprite": "systems/dnd5e/tokens/fey/Sprite.webp",
  "Speaker Imp": "systems/dnd5e/tokens/fiend/Imp.webp",
  "Loose Needle": "underfoot/creatures/token/loose-needle.webp",
  "Doll's Sock": "underfoot/creatures/token/doll-s-sock.webp",
  "Thimble Warden": "underfoot/creatures/token/thimble-warden.webp",
  "Sugar Lump Mimic": "underfoot/creatures/token/sugar-lump-mimic.webp",
  "Peg Doll": "underfoot/creatures/token/peg-doll.webp",
  "Clipping Swarm": "underfoot/creatures/token/clipping-swarm.webp",
  "Under-bed Shadow": "systems/dnd5e/tokens/undead/Shadow.webp",
  "Crust Bug": "systems/dnd5e/tokens/monstrosity/RustMonster.webp",
  "Shrieker Mould": "systems/dnd5e/tokens/plant/Shrieker.webp"
}
const HAZARDS = ["Brown Mould","Yellow Mould","Green Slime"]
const FRACTIONS = { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }

// The folder of that name under that parent, made if absent.
async function folder(name, parent, extra = {}) {
  const up = parent?.id ?? null
  return game.folders.find(f => f.type === 'Actor' && f.name === name && (f.folder?.id ?? null) === up)
    ?? await Folder.create({ name, type: 'Actor', folder: up, ...extra })
}

const root = await folder('Underfoot Creatures')
let filed = 0
for (const actor of [...game.actors]) {
  const kind = SIDE[actor.name]
  if (!kind || actor.type !== 'npc') continue
  // Ratings sort by number, so their folders are ordered by hand.
  const group = await folder(kind, root, { sorting: 'm' })
  const rating = actor.system.details.cr
  // Hazards have no rating, so they sit first in a folder of their own.
  const home = HAZARDS.includes(actor.name)
    ? await folder('Hazards', group, { sort: 0 })
    : await folder(`CR ${FRACTIONS[rating] ?? rating}`, group, { sort: Math.round((rating + 1) * 1000) })
  const change = { folder: home.id }
  const picture = ART[actor.name]
  if (picture) {
    Object.assign(change, {
      'prototypeToken.name': actor.name,
      'prototypeToken.texture.src': picture,
      'prototypeToken.randomImg': false,
    })
    // A photo token carries its own rim.
    if (picture.startsWith('underfoot/')) change['prototypeToken.ring.enabled'] = false
  }
  const across = SQUARES[actor.name]
  if (across) Object.assign(change, { 'prototypeToken.width': across, 'prototypeToken.height': across })
  await actor.update(change)
  filed++
}

// Folders left empty by earlier loads.
for (const old of game.folders.filter(f => f.type === 'Actor' && ['Foundry MCP Creatures', 'Unnatural Creatures'].includes(f.name))) {
  if (!old.contents.length && !game.folders.some(f => f.folder?.id === old.id)) await old.delete()
}
ui.notifications.info(`Underfoot: ${filed} of ${Object.keys(SIDE).length} creatures filed.`)
