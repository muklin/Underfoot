// Loads the Boon cards into the open Foundry world as items, in the folder "Underfoot Boons".
//   node tools/foundry-boons.mjs               every Boon not already there
//   node tools/foundry-boons.mjs 1 7 36        only those card numbers
//   node tools/foundry-boons.mjs --dry         show the first item, send nothing
// Needs Foundry running with a dnd5e world, a Gamemaster connected and the foundry-mcp backend.
// Let it finish by itself and send its output to a file; the backend dies if a client drops.

import { fileURLToPath } from 'node:url'
import { BOONS } from './card-effects.mjs'
import { load } from './deck.mjs'
import { activityId, client } from './foundry-creatures.mjs'

export const FOLDER = 'Underfoot Boons'
const ACTIVATION = { action: 'action', bonus: 'bonus', reaction: 'reaction' }
const RECOVERY = { long: 'lr', short: 'sr' }
const TYPE = { consumable: 'consumable', equipment: 'equipment', weapon: 'weapon', loot: 'loot', tool: 'tool' }
const WEAPONS = {
  rapier: { type: { value: 'martialM', baseItem: 'rapier' }, damage: { base: { number: 1, denomination: 8, types: ['piercing'] } }, properties: ['fin'], magicalBonus: 1 },
  spear: { type: { value: 'simpleM', baseItem: 'spear' }, damage: { base: { number: 1, denomination: 6, types: ['piercing'] } }, properties: ['thr', 'ver'], magicalBonus: 1 },
}
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// The item for one Boon. `card` is the card from the Deck, for its name and fiction.
export function itemData(boon, card) {
  const mark = card.text.match(/^\[(.+?)\]/)?.[1] ?? ''
  const story = card.text.replace(/^\[.+?\]\s*/, '')
  const system = {
    description: { value: `<p><em>${escape(mark)}: ${escape(story)}</em></p><p>${escape(boon.effect)}</p>` },
    rarity: boon.rarity,
    price: { value: boon.price, denomination: 'gp' },
    quantity: 1,
  }
  if (boon.kind === 'consumable') system.type = { value: boon.sub }
  if (boon.kind === 'equipment') Object.assign(system, { type: { value: boon.sub }, equipped: false, attunement: '' })
  if (boon.kind === 'loot') system.type = { value: boon.sub }
  if (boon.kind === 'equipment' && boon.sub === 'shield') system.armor = { value: 2, magicalBonus: 1 }
  if (boon.kind === 'weapon') Object.assign(system, WEAPONS[boon.sub])
  if (boon.sub === 'spear') system.range = { value: 20, long: 60, units: 'ft' }

  // Once-only items are used up; the rest recover on a rest.
  if (boon.uses === 'once') system.uses = { max: '1', spent: 0, recovery: [], autoDestroy: true }
  if (RECOVERY[boon.uses]) system.uses = { max: '1', spent: 0, recovery: [{ period: RECOVERY[boon.uses], type: 'recoverAll' }] }
  if (ACTIVATION[boon.act]) {
    const id = activityId(card.name, 'use')
    system.activities = {
      [id]: {
        _id: id, type: 'utility',
        activation: { type: ACTIVATION[boon.act], value: 1, override: false },
        ...(boon.uses ? { consumption: { targets: [{ type: 'itemUses', value: '1', target: '' }] } } : {}),
      },
    }
  }
  return { name: card.name, type: TYPE[boon.kind], img: 'icons/svg/item-bag.svg', system }
}

async function run(numbers, dry) {
  const { cards } = load()
  const byNumber = new Map(cards.map(c => [c.number, c]))
  const chosen = BOONS.filter(b => !numbers.length || numbers.includes(b.n))
  const items = chosen.map(b => itemData(b, byNumber.get(b.n)))
  if (dry) return console.log(JSON.stringify(items[0], null, 1))
  const { call, close } = await client()
  try {
    const world = await call('get-world-info')
    console.log(`world: ${world.title}`)
    const have = await call('manage-world-items', { action: 'list', folder: FOLDER })
    const names = new Set((have.items ?? have ?? []).map?.(i => i.name) ?? [])
    const fresh = items.filter(i => !names.has(i.name))
    console.log(`${items.length} chosen, ${names.size} already there, ${fresh.length} to make`)
    for (let i = 0; i < fresh.length; i += 10) {
      const batch = fresh.slice(i, i + 10)
      await call('manage-world-items', { action: 'create', folder: FOLDER, items: batch })
      console.log(`made ${batch.map(b => b.name).join(', ')}`)
    }
  } finally {
    close()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase()) {
  const args = process.argv.slice(2)
  run(args.filter(a => /^\d+$/.test(a)).map(Number), args.includes('--dry')).catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
