// Moulds and animated plants, in the shape of creature-data.mjs. Size follows mm:
// the working part of a plant, or the width of a patch. "why" stays out of Foundry.
// Mould hazards put the Dungeon Master's Guide numbers, from memory, in our words.
//   node tools/flora.mjs     rewrite docs/creatures/flora.md

const PLANT = { creatureType: 'plant', senses: 'Blindsight 30 ft.', cond: 'Blinded, Deafened, Frightened' }
// A patch is no creature: its rating and Hit Points only place a token.
const PATCH = {
  kind: 'mould', hazard: true, cr: 0, build: 'Tiny', creatureType: 'plant', ac: 5, hd: 1, abil: '1 1 10 1 1 1', speed: '0 ft.',
}

export const flora = [
  // ---------- mould hazards ----------
  {
    ...PATCH, name: 'Brown Mould', mm: 20, look: 'furry brown patch, bitterly cold', imm: 'Fire',
    traits: [
      ['Heat Drinker', 'The air within 30 feet is cold. Nothing but cold harms the patch, and any Cold damage destroys it.'],
      ['Feeds on Flame', 'A flame brought within 5 feet makes it grow toward the flame until it covers a 10-foot square.'],
    ],
    actions: [['Chill', '*Constitution Saving Throw:* 12, each creature within 5 feet that moves there on a turn or starts its turn there. *Failure:* 22 (4d10) Cold damage. *Success:* half damage.']],
    rooms: 'Kitchen, Basement', way: 'keep back; freeze it',
    why: 'A cold damp winter corner that drinks whatever warmth comes near.',
  },
  {
    ...PATCH, name: 'Yellow Mould', mm: 10, look: 'powdery yellow bloom',
    traits: [['Sunburnt', 'Sunlight or any Fire damage destroys the patch.']],
    actions: [['Spore Cloud', 'When the patch is touched it bursts. *Constitution Saving Throw:* 15, each creature within 10 feet. *Failure:* 11 (2d10) Poison damage and the Poisoned condition for 1 minute. While Poisoned this way it takes 5 (1d10) Poison damage at the start of each of its turns, and repeats the save at the end of each turn, ending the effect on a success.']],
    rooms: 'Pantry, Basement', way: 'do not touch it; let in the sun',
    why: 'Old bread and a shut door.',
  },
  {
    ...PATCH, name: 'Green Slime', mm: 10, look: 'wet green film on walls and ceilings', senses: 'Blindsight 30 ft.',
    traits: [
      ['Cling', 'A creature it lands on takes the damage again at the start of each of its turns, until the slime is scraped off or destroyed.'],
      ['Dissolve', 'Wood and metal take 11 (2d10) Acid damage each round. A plain wooden or metal tool used to scrape it off is ruined.'],
      ['Weakness', 'Sunlight, a cure for disease, or any Cold, Fire or Radiant damage destroys the patch.'],
    ],
    actions: [['Drop', 'It falls when something moves below. A creature that has noticed it saves; others cannot. *Dexterity Saving Throw:* 10, one creature below. *Failure:* 5 (1d10) Acid damage.']],
    rooms: 'Bathroom, Garden gutters', way: 'look up; burn it or open the curtains',
    why: 'Gutters and drains that never dry.',
  },

  // ---------- flytraps ----------
  {
    ...PLANT, kind: 'plant', name: 'Flytrap Seedling', cr: 0.5, build: 'Medium', mm: 12, look: 'one small hinged mouth on a stalk, red inside',
    ac: 12, hd: 4, abil: '14 8 12 1 10 2', speed: '0 ft.',
    actions: [['Snap', '*Melee Attack Roll:* +4, reach 5 ft. 7 (2d4 + 2) Piercing damage. A Medium or smaller target is Grappled (escape 12).']],
    atk: 4, dpr: 7, rooms: 'windowsill pots in the Kitchen', way: 'step out of reach',
    why: 'Seed from the windowsill flytrap, rooted wherever it fell.',
  },
  {
    ...PLANT, kind: 'plant', name: 'Venus Flytrap', cr: 2, build: 'Large', mm: 25, look: 'a great toothed trap on a thick stalk',
    ac: 13, hd: 6, abil: '16 8 14 1 12 3', speed: '0 ft.',
    traits: [['Digest', 'A creature Grappled by it takes 3 (1d6) Acid damage at the start of each of its turns.']],
    actions: [['Snap', '*Melee Attack Roll:* +5, reach 5 ft. 14 (2d10 + 3) Piercing damage. A Large or smaller target is Grappled (escape 13). It holds one creature at a time.']],
    atk: 5, dpr: 14, rooms: 'Kitchen, Bathroom windowsill', way: 'feed it something else; it shuts for days',
    why: 'A bought houseplant that learned to listen for small feet.',
  },
  {
    ...PLANT, kind: 'plant', name: 'Great Flytrap', cr: 4, build: 'Huge', mm: 50, look: 'a cluster of old jaws, husks heaped below',
    ac: 15, hd: 8, abil: '18 8 16 1 12 3', speed: '0 ft.',
    traits: [['Digest', 'A creature Grappled by it takes 3 (1d6) Acid damage at the start of each of its turns.']],
    actions: [
      ['Multiattack', 'Two Snaps.'],
      ['Snap', '*Melee Attack Roll:* +6, reach 10 ft. 13 (2d8 + 4) Piercing damage. A Large or smaller target is Grappled (escape 14). Each jaw holds one creature.'],
    ],
    atk: 6, dpr: 26, rooms: 'a neglected sunroom or greenhouse', way: 'flee: it cannot follow',
    why: 'Fed for years by somebody, and nobody says who.',
  },

  // ---------- other grabbers ----------
  {
    ...PLANT, kind: 'plant', name: 'Bladderwort', cr: 0.25, build: 'Small', mm: 5, look: 'native; green threads hung with clear pouches, underwater',
    ac: 12, hd: 3, abil: '12 14 12 1 10 2', speed: 'swim 5 ft.',
    traits: [['Water Bound', 'It cannot leave water.']],
    actions: [['Suck', '*Melee Attack Roll:* +4, reach 5 ft. 6 (1d8 + 2) Bludgeoning damage. A Small or smaller target is Grappled (escape 12).']],
    atk: 4, dpr: 6, rooms: 'Garden pond, a forgotten vase', way: 'stay out of the water',
    why: 'Pond water carried indoors with cut flowers.',
  },
  {
    ...PLANT, kind: 'plant', name: 'Spider Plant', cr: 0.5, build: 'Medium', mm: 40, look: 'striped leaves, long runners with plantlets',
    ac: 12, hd: 4, abil: '10 14 12 1 10 4', speed: '15 ft., climb 15 ft.',
    actions: [['Runner Lash', '*Melee Attack Roll:* +4, reach 15 ft. 7 (2d4 + 2) Bludgeoning damage. A Medium or smaller target is pulled 5 feet.']],
    atk: 4, dpr: 7, rooms: 'Living Room, Bathroom shelves', way: 'cut the runner; it sulks',
    why: 'Watered with whatever was in the cup, once too often.',
  },
  {
    ...PLANT, kind: 'plant', name: 'Sundew', cr: 1, build: 'Large', mm: 30, look: 'native; reddish rosette, every hair holding a bright drop',
    ac: 13, hd: 4, abil: '14 16 12 1 12 3', speed: '0 ft.',
    actions: [['Sticky Leaf', '*Melee Attack Roll:* +5, reach 10 ft. 10 (2d6 + 3) Acid damage. A Medium or smaller target is Restrained (escape 13).']],
    atk: 5, dpr: 10, rooms: 'boggy corners of the Garden', way: 'keep to dry ground',
    why: 'Bog plant gone hungry since the flies learned better.',
  },
  {
    ...PLANT, kind: 'plant', name: 'Bush Lawyer', cr: 2, build: 'Large', mm: 60, look: 'native bramble; thin canes with red hooks',
    ac: 13, hd: 6, abil: '14 16 14 1 10 3', speed: '10 ft., climb 10 ft.',
    traits: [['Snagging Thicket', 'Ground within 5 feet of it is Difficult Terrain.']],
    actions: [
      ['Multiattack', 'Two Hooked Canes.'],
      ['Hooked Cane', '*Melee Attack Roll:* +5, reach 10 ft. 7 (1d8 + 3) Piercing damage. A Medium or smaller target is Grappled (escape 13).'],
    ],
    atk: 5, dpr: 14, rooms: 'Garden fence, creeping in at a window', way: 'go slowly; struggling makes it worse',
    why: 'Takes its name seriously: whatever it holds, it keeps.',
  },
  {
    ...PLANT, kind: 'plant', name: 'Ongaonga', cr: 3, build: 'Huge', mm: 70, look: 'native tree nettle; broad toothed leaves bristling with white needles',
    ac: 14, hd: 8, abil: '16 12 14 1 10 3', speed: '5 ft.',
    actions: [
      ['Multiattack', 'Two Stinging Fronds.'],
      ['Stinging Frond', '*Melee Attack Roll:* +5, reach 10 ft. 7 (1d8 + 3) Piercing damage plus 5 (1d10) Poison damage.'],
    ],
    atk: 5, dpr: 24, rooms: 'Garden edge, a pot that nobody dares move', way: 'never touch it; go round',
    why: 'A seedling that came in on a boot, and was never weeded.',
  },

  {
    ...PLANT, kind: 'plant', name: 'Pitcher Plant', cr: 3, build: 'Huge', mm: 80, look: 'a hooded tube of mottled green and red, slick at the lip',
    ac: 12, hd: 8, abil: '17 8 14 1 12 3', speed: '0 ft.',
    actions: [
      ['Multiattack', 'Two Lid Lashes.'],
      ['Lid Lash', '*Melee Attack Roll:* +5, reach 10 ft. 12 (2d8 + 3) Bludgeoning damage.'],
      ['Gulp', '*Strength Saving Throw:* 13, one creature within 5 feet. *Failure:* it falls in and has the Restrained condition, taking 7 (2d6) Acid damage at the start of each of its turns until it climbs out (escape 13).'],
    ],
    atk: 5, dpr: 24, rooms: 'Bathroom windowsill, greenhouse', way: 'stay off the lip; tip the pot',
    why: 'A gift plant, fond of anything that falls in.',
  },
]
