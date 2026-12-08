// Loads the moulds and plants into the open Foundry world.
//   node tools/foundry-flora.mjs                  all of them
//   node tools/foundry-flora.mjs "Sundew" ...     named ones
// Works as foundry-creatures.mjs does, and writes the same macro.

import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flora } from './flora-data.mjs'
import { load } from './foundry-creatures.mjs'

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  const names = process.argv.slice(2)
  const unknown = names.filter(n => !flora.some(c => c.name === n))
  if (unknown.length) {
    console.error(`no mould or plant called: ${unknown.join(', ')}`)
    process.exitCode = 1
  } else {
    load(names.length ? flora.filter(c => names.includes(c.name)) : flora).catch(error => {
      console.error(error.message)
      process.exitCode = 1
    })
  }
}
