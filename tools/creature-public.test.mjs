import assert from 'node:assert/strict'
import { test } from 'node:test'
import { creatures } from './creature-data.mjs'
import { publicText } from './creature-public.mjs'
import { magic } from './magic-data.mjs'
import { flora } from './flora-data.mjs'

test('every creature has public text, and no text is left over', () => {
  assert.deepEqual(Object.keys(publicText).sort(), [...creatures, ...magic, ...flora].map(c => c.name).sort())
})

test('public text is short and holds no numbers, rules words or reasons', () => {
  for (const [name, text] of Object.entries(publicText)) {
    assert.ok(text.split(' ').length <= 45, name)
    assert.doesNotMatch(text, /\d|Saving Throw|Hit Points|Bloodied|Grappled|\*/, name)
  }
  for (const c of magic) assert.ok(!publicText[c.name].includes(c.why), c.name)
})
