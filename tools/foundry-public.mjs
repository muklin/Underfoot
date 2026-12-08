// Sends only the public biography of each creature to the open Foundry world.
//   node tools/foundry-public.mjs
// Needs Foundry running, a Gamemaster connected and the foundry-mcp backend.
// Ownership stays as it is: a Player reads the text once given Limited.

import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { publicText } from './creature-public.mjs'
import { client, publicHtml } from './foundry-creatures.mjs'

async function send() {
  const { call, close } = await client()
  try {
    const found = (await call('list-characters', { type: 'npc' })).characters.filter(a => publicText[a.name])
    const updates = found.map(a => ({ id: a.id, system: { details: { biography: { public: publicHtml(a.name) } } } }))
    for (let i = 0; i < updates.length; i += 20) await call('manage-actors', { action: 'update', updates: updates.slice(i, i + 20) })
    console.log(`${updates.length} creatures given public text`)
    const missing = Object.keys(publicText).filter(name => !found.some(a => a.name === name))
    if (missing.length) console.log(`not in the world: ${missing.join(', ')}`)
  } finally {
    close()
  }
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  send().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
