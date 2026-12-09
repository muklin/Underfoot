// The Boon items: each is a copy of a dnd5e library entry, renamed for its card
// (docs/adr/0007-boons-from-the-library.md). What each card is built from is in cards.json.

import { escape } from './table.mjs'

export const FOLDER = 'Underfoot Boons'
const ITEMS = 'Compendium.dnd5e.equipment24.Item.'
const SPELLS = 'Compendium.dnd5e.spells24.Item.'
const ADAMANTINE = 'dmgAdamantineArm'
// The book's save DC and attack bonus for a spell scroll, by the spell's level.
const SCROLL = [[2, 13, 5], [4, 15, 7], [5, 17, 9]]

// The library entries a Boon is copied from: ids to fetch.
export function sources(boon) {
  if (boon.type === 'item') return [ITEMS + boon.id]
  if (boon.type === 'magic') return [ITEMS + boon.id, ...(boon.adamantine ? [ITEMS + ADAMANTINE] : [])]
  if (boon.type === 'spell') return [SPELLS + boon.id]
  return []
}

function intro(card) {
  const [, mark = '', story = card.text] = card.text.match(/^\[(.+?)\]\s*(.*)$/) ?? []
  return `<p><em>${mark ? `${escape(mark)}: ` : ''}${escape(story)}</em></p>`
    + (card.boon.object ? `<p>What it is: ${escape(card.boon.object)}.</p>` : '')
}

const charges = (n = 1) => ({ max: String(n), spent: 0, recovery: [], autoDestroy: true })
// Which round of which fight it is; nothing outside a fight.
export const roundOf = combat => combat?.started ? `${combat.id}:${combat.round}` : null
const spend = { targets: [{ type: 'itemUses', value: '1', target: '' }] }

const keepsake = (card, type, img, system) => ({
  name: card.name, type, img,
  system: { quantity: 1, rarities: [card.boon.rarity], price: { value: card.boon.price, denomination: 'gp' }, ...system },
})

// The item for one Boon, or nothing for an event. `found` holds the library entries named by
// `sources`; `creature` is the one a summons calls; `id` makes document ids.
export function itemData(card, { found = [], creature, id }) {
  const { boon } = card
  const [source, extra] = found
  if (boon.type === 'event') return null

  if (boon.type === 'item' || boon.type === 'magic') {
    const data = structuredClone(source)
    for (const key of ['_id', 'folder', 'sort', 'ownership', '_stats']) delete data[key]
    data.name = card.name
    const system = data.system
    const book = system.description?.value ?? ''
    let works = `Works as ${boon.base}.`
    if (boon.type === 'magic') {
      system.properties = [...new Set([...(system.properties ?? []), 'mgc'])]
      system.rarities = [boon.rarity]
      delete system.rarity
      system.price = { value: boon.price, denomination: 'gp' }
      if (boon.adamantine) works = `Works as Adamantine ${boon.base}.`
      else {
        if (data.type === 'weapon') system.magicalBonus = 1
        else system.armor = { ...system.armor, magicalBonus: 1 }
        works = `Works as ${boon.base} +1.`
      }
    }
    system.description = { ...system.description, value: `${intro(card)}<p><strong>${works}</strong></p>${extra?.system.description.value ?? ''}${book}` }
    return data
  }

  if (boon.type === 'spell') {
    const [, dc, attack] = SCROLL.find(([max]) => boon.level <= max)
    const activity = id()
    const uses = boon.uses ? `${boon.uses} uses, each casts` : 'One use: casts'
    const notes = (boon.free ? ' Free action.' : '') + (boon.oncePerRound ? ' Not twice in one round.' : '')
    const data = keepsake(card, 'consumable', source.img, {
      type: { value: 'trinket' }, properties: ['mgc'], uses: charges(boon.uses),
      description: { value: `${intro(card)}<p><strong>${uses} @UUID[${SPELLS}${boon.id}]{${boon.base}}</strong> (save DC ${dc}, attack +${attack}).${notes}</p>` },
      activities: {
        [activity]: {
          _id: activity, type: 'cast', consumption: spend,
          ...(boon.free ? { activation: { type: 'special', override: true } } : {}),
          spell: {
            uuid: SPELLS + boon.id, level: String(boon.level), spellbook: false,
            properties: ['vocal', 'somatic', 'material'],
            challenge: { save: dc, attack, override: true },
          },
        },
      },
    })
    return boon.oncePerRound ? { ...data, flags: { 'underfoot-cards': { oncePerRound: true } } } : data
  }

  if (boon.type === 'summon') {
    const activity = id()
    return keepsake(card, 'consumable', creature.img, {
      type: { value: 'trinket' }, properties: ['mgc'], uses: charges(),
      description: { value: `${intro(card)}<p><strong>One use: summons @UUID[${creature.uuid}]{${escape(creature.name)}}</strong> for 1 minute.</p>` },
      activities: {
        [activity]: {
          _id: activity, type: 'summon', consumption: spend,
          activation: { type: 'action' }, duration: { units: 'minute', value: '1' },
          profiles: [{ _id: id(), count: '1', uuid: creature.uuid }], summon: { prompt: true },
        },
      },
    })
  }

  const description = { value: `${intro(card)}<p>${escape(boon.effect)}</p>` }
  if (boon.type === 'loot') return keepsake(card, 'loot', 'icons/svg/item-bag.svg', { type: { value: boon.sub }, description })
  if (!boon.once) return keepsake(card, 'equipment', 'icons/svg/item-bag.svg', { type: { value: 'trinket' }, description })
  const activity = id()
  return keepsake(card, 'consumable', 'icons/svg/item-bag.svg', {
    type: { value: 'trinket' }, description, uses: charges(),
    activities: { [activity]: { _id: activity, type: 'utility', activation: { type: 'action' }, consumption: spend } },
  })
}

// ---- In Foundry

async function creatureFor(name) {
  const own = game.actors.find(a => a.name === name && a.type === 'npc')
  const found = own ?? game.packs.get('dnd5e.actors24')?.index.find(a => a.name === name)
  if (!found) throw new Error(`no creature called "${name}"`)
  return { name, img: found.img, uuid: found.uuid }
}

async function make(card) {
  const found = []
  for (const uuid of sources(card.boon)) {
    const document = await fromUuid(uuid)
    if (!document) throw new Error(`not in the library: ${card.boon.base}`)
    found.push(document.toObject())
  }
  const creature = card.boon.type === 'summon' ? await creatureFor(card.boon.base) : null
  return itemData(card, { found, creature, id: () => foundry.utils.randomID() })
}

// Makes or remakes every Boon item. An item keeps its id; one that cannot be made is left as it was.
export async function buildBoons(cards) {
  const folder = game.folders.find(f => f.type === 'Item' && f.name === FOLDER)
    ?? await Folder.implementation.create({ name: FOLDER, type: 'Item' })
  const done = { made: 0, removed: 0, failed: [] }
  for (const card of cards.filter(c => c.boon)) {
    try {
      const data = await make(card)
      const old = game.items.filter(i => i.folder?.id === folder.id && i.name === card.name).map(i => i.id)
      if (old.length) await Item.implementation.deleteDocuments(old)
      if (!data) {
        done.removed += old.length
        continue
      }
      await Item.implementation.create({ ...data, ...(old.length ? { _id: old[0] } : {}), folder: folder.id }, { keepId: true })
      done.made++
    } catch (error) {
      console.error(`underfoot-cards | ${card.name}`, error)
      done.failed.push(`${card.name}: ${error.message}`)
    }
  }
  return done
}
