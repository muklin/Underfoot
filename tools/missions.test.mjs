// node --test tools/missions.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyBoard, foePlayers, here, move, played, saveMission, schedule } from '../foundry-module/underfoot/scripts/missions-logic.mjs'
import { MISSIONS, follow } from '../foundry-module/underfoot/scripts/hotspot-logic.mjs'
import { boardHtml, scheduleHtml } from '../foundry-module/underfoot/scripts/missions.mjs'

const user = (id, commits, foes) => ({ id, name: id, isGM: id === 'gm', commits, foes })
const made = (...missions) => missions.reduce(saveMission, emptyBoard())
const titles = lines => lines.map(l => l.title)
const two = () => made(
  { title: 'Bees', place: 'Shed', players: 2, encounters: 'Smoke\n\n Hive ' },
  { title: 'Lost Cog', place: 'shed', players: 1 },
)

test('a Mission needs a title and at least one Player; kept Encounters keep their ids', () => {
  const book = two()
  const [bees] = book.missions
  assert.deepEqual(bees.encounters.map(e => e.title), ['Smoke', 'Hive'])
  assert.throws(() => saveMission(book, { title: ' ' }), /title/)
  assert.equal(saveMission(book, { title: 'x', players: '0' }).missions.at(-1).players, 1)
  const edited = saveMission(book, { ...bees, encounters: 'Hive\nQueen' }).missions[0]
  assert.equal(edited.encounters[0].id, bees.encounters[1].id)
  assert.equal(new Set(edited.encounters.map(e => e.id)).size, 2)
})

test('Encounters queue in the order Missions were raised, short of Players or not', () => {
  const book = two()
  const [bees, cog] = book.missions
  assert.deepEqual(schedule(book, [user('sam'), user('gm', { [bees.id]: 1 })]), [])
  const users = [user('sam', { [bees.id]: 20 }), user('kim', { [cog.id]: 10 })]
  const lines = schedule(book, users)
  assert.deepEqual(titles(lines), ['Lost Cog', 'Smoke', 'Hive'])
  assert.deepEqual(lines.map(l => l.short), [0, 1, 1])
})

test('the GM moves lines, and later ones join the end', () => {
  let book = two()
  const [bees, cog] = book.missions
  const sam = user('sam', { [bees.id]: 1 })
  book = move(book, [sam], bees.encounters[1].id, -1)
  assert.deepEqual(titles(schedule(book, [sam])), ['Hive', 'Smoke'])
  assert.deepEqual(titles(schedule(book, [sam, user('kim', { [cog.id]: 0.5 })])), ['Hive', 'Smoke', 'Lost Cog'])
  assert.equal(move(book, [sam], bees.encounters[1].id, -1), book)
})

test('a played Encounter leaves; a Mission all played leaves the place', () => {
  let book = two()
  const [bees, cog] = book.missions
  const users = [user('sam', { [bees.id]: 1, [cog.id]: 2 })]
  for (const line of schedule(book, users)) book = played(book, line.id)
  assert.deepEqual(schedule(book, users), [])
  assert.deepEqual(here(book, 'Shed', false), [])
  assert.equal(here(book, 'SHED', true).length, 2)
})

test('foes are offered by those not playing; each side sees its own buttons', () => {
  global.foundry = { utils: { escapeHTML: text => text.replace(/</g, '&lt;') } }
  const book = made({ title: '<Bees>', place: 'Shed', players: 2 })
  const [{ id }] = book.missions
  const users = [user('sam', { [id]: 1 }, { [id]: 2 }), user('kim', undefined, { [id]: 3 })]
  const [line] = schedule(book, users)
  assert.deepEqual(foePlayers(line, users).map(u => u.id), ['kim'])
  assert.match(scheduleHtml(book, users, users[1]), /Join Mission[\s\S]*Withdraw: run the foes/)
  assert.doesNotMatch(scheduleHtml(book, users, users[0]), /run the foes/)
  assert.match(scheduleHtml(book, users, { id: 'gm', isGM: true }), /▲[\s\S]*Give selected foes to kim/)
  assert.match(boardHtml(book, users, 'Shed', users[1]), /&lt;Bees>[\s\S]*1 of 2 joined: sam[\s\S]*>Join</)
})

test('a Hotspot set to Missions opens the list for its name', async () => {
  const asked = []
  await follow({ name: 'Shed', link: MISSIONS }, { board: name => asked.push(name) })
  assert.deepEqual(asked, ['Shed'])
})
