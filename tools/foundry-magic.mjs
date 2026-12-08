// Loads the magical creatures into the open Foundry world.
//   node tools/foundry-magic.mjs                    all of them
//   node tools/foundry-magic.mjs "Peg Doll" ...     named ones
// Each is a copy of its base creature in the free rules pack, under its House
// name. "why" and "rooms" stay out of Foundry; Players get the public text.
// A creature already there is kept.
// Needs Foundry running with a dnd5e world, a Gamemaster connected and the
// foundry-mcp backend listening. Photos come from creature-tokens.py.
// Then run the macro it writes, once, inside Foundry: folder and token pictures.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RECORDS } from './creature-images.mjs'
import { MACRO, client, copyPictures, imagePath, photoCredit, publicHtml, writeMacro } from './foundry-creatures.mjs'
import { magic } from './magic-data.mjs'

const PACK = 'dnd5e.actors24'

async function load(chosen) {
  const credits = JSON.parse(readFileSync(RECORDS, 'utf8'))
  const photos = chosen.filter(c => !c.art)
  const { call, close } = await client()
  try {
    const world = await call('get-world-info')
    const system = world.system?.id ?? world.system
    if (system !== 'dnd5e') throw new Error(`world "${world.title}" runs ${system}, not dnd5e`)
    console.log(`world: ${world.title}`)
    const pictures = copyPictures(photos)
    console.log(`pictures -> ${pictures}`)

    const npcs = async () => new Map((await call('list-characters', { type: 'npc' })).characters.map(a => [a.name, a.id]))
    const had = await npcs()
    for (const c of chosen) {
      if (had.has(c.name)) continue
      await call('create-actor-from-compendium', { packId: PACK, itemId: c.id, names: [c.name] })
      console.log(`created ${c.name}`)
    }
    const ids = await npcs()
    const lost = chosen.filter(c => !ids.has(c.name)).map(c => c.name)
    if (lost.length) throw new Error(`not created: ${lost.join(', ')}`)

    for (const c of chosen) {
      const biography = { public: publicHtml(c.name) }
      const update = { id: ids.get(c.name), img: c.art ?? imagePath('portrait', c.name), system: { details: { biography } } }
      if (!c.art) {
        // The photo licence asks for a credit beside the picture.
        const entry = await call('get-compendium-entry-full', { packId: PACK, entryId: c.id })
        const text = entry.fullData?.system?.details?.biography?.value
        if (text === undefined) throw new Error(`${c.name}: no biography in the base creature`)
        biography.value = `${text}\n${photoCredit(credits[c.name])}`
      }
      await call('manage-actors', { action: 'update', updates: [update] })
      if (c.name !== c.base && c.base === 'Steam Mephit') {
        const items = (await call('get-character', { identifier: ids.get(c.name) })).items
        const breath = items.find(i => i.name === 'Steam Breath')
        const name = c.features.find(f => f.endsWith(' Breath'))
        if (breath) await call('manage-actors', { action: 'update-items', actorIdentifier: ids.get(c.name), itemUpdates: [{ id: breath.id, name }] })
      }
    }
    writeMacro(pictures)
    console.log(`${chosen.length} creatures, macro -> ${MACRO}`)
  } finally {
    close()
  }
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  const names = process.argv.slice(2)
  const unknown = names.filter(n => !magic.some(c => c.name === n))
  if (unknown.length) {
    console.error(`no creature called: ${unknown.join(', ')}`)
    process.exitCode = 1
  } else {
    load(names.length ? magic.filter(c => names.includes(c.name)) : magic).catch(error => {
      console.error(error.message)
      process.exitCode = 1
    })
  }
}
