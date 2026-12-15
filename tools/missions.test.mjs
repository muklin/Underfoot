// node --test tools/missions.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addRandom, emptyBoard, foePlayers, here, move, played, saveMission, schedule } from '../foundry-module/underfoot/scripts/missions-logic.mjs'
import { fit, panelRows } from '../foundry-module/underfoot/scripts/home-view.mjs'
import { levelAt } from '../foundry-module/underfoot/scripts/levels.mjs'
import { isModifier, randomDraw } from '../foundry-module/underfoot-cards/scripts/table.mjs'
import { moduleData } from './build-module.mjs'
import { load } from './deck.mjs'
import { cast, isVillage, kindOf, pageFor, shareOf, slim, chooseMap, challengeOf, crText, canReduce, scaleCreatures, scaled } from '../foundry-module/underfoot/scripts/random-logic.mjs'
import { MISSIONS, follow } from '../foundry-module/underfoot/scripts/hotspot-logic.mjs'
import { boardHtml, placeOptions, scheduleHtml } from '../foundry-module/underfoot/scripts/missions.mjs'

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

test('each Mission queues its next Encounter only, in the order raised, short of Players or not', () => {
  const book = two()
  const [bees, cog] = book.missions
  assert.deepEqual(schedule(book, [user('sam'), user('gm', { [bees.id]: 1 })]), [])
  const users = [user('sam', { [bees.id]: 20 }), user('kim', { [cog.id]: 10 })]
  const lines = schedule(book, users)
  assert.deepEqual(titles(lines), ['Lost Cog', 'Smoke'])
  assert.deepEqual(lines.map(l => l.short), [0, 1])
  // A Mission with all its Players goes above one raised earlier but still waiting.
  const later = [user('sam', { [bees.id]: 1 }), user('kim', { [cog.id]: 2 })]
  assert.deepEqual(titles(schedule(book, later)), ['Lost Cog', 'Smoke'])
})

test('the GM moves lines within their part only', () => {
  let book = two()
  const [bees, cog] = book.missions
  const full = [user('sam', { [bees.id]: 1, [cog.id]: 2 }), user('kim', { [bees.id]: 1.5 })]
  assert.deepEqual(titles(schedule(book, full)), ['Smoke', 'Lost Cog'])
  book = move(book, full, cog.id, -1)
  assert.deepEqual(titles(schedule(book, full)), ['Lost Cog', 'Smoke'])
  assert.equal(move(book, full, cog.id, -1), book)
  // Smoke waits for a second Player, so it cannot be moved above the confirmed Lost Cog.
  const short = [full[0]]
  assert.equal(move(book, short, bees.encounters[0].id, -1), book)
})

test('a played Encounter brings the next, at the end; a Mission all played leaves the place', () => {
  let book = two()
  const [bees, cog] = book.missions
  const users = [user('sam', { [bees.id]: 1, [cog.id]: 2 }), user('kim', { [bees.id]: 1.5 })]
  assert.deepEqual(titles(schedule(book, users)), ['Smoke', 'Lost Cog'])
  book = played(book, users, bees.encounters[0].id)
  assert.deepEqual(titles(schedule(book, users)), ['Lost Cog', 'Hive'])
  book = played(book, users, cog.id)
  assert.deepEqual(titles(schedule(book, users)), ['Hive'])
  book = played(book, users, bees.encounters[1].id)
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

test('the Home panel shows five lines; the map fits the free part of the window', () => {
  const line = n => ({ title: `Encounter ${n}`, short: n % 2, joined: [{ id: 'u1', name: 'sam' }], mission: { id: `m${n}` } })
  const rows = panelRows([1, 2, 3, 4, 5, 6, 7].map(line))
  assert.deepEqual(rows[0], { title: 'Encounter 1', pending: true, note: 'Playing: sam (needs 1 more)' })
  assert.deepEqual([rows.length, rows[1].title, rows[1].note, rows[5].title], [6, '2. Encounter 2', 'Playing: sam', 'and 2 more'])
  const [first] = panelRows([line(1)], 'u1')
  assert.deepEqual([first.mission, first.mine, panelRows([line(1)], 'u2')[0].mine], ['m1', true, false])
  const map = { x: 0, y: 0, width: 1000, height: 500 }
  const view = fit(map, { width: 2000, height: 1000 }, { left: 0, right: 2000, top: 0, bottom: 900 })
  assert.equal(view.scale, 900 / 500 * 0.98)
  assert.equal(view.x, 500)
  // The map's middle sits in the middle of the free part, above the window's middle.
  assert.equal(Math.round((250 - view.y) * view.scale + 500), 450)
})

test('an unscheduled Mission keeps its buttons on its own line', () => {
  const html = scheduleHtml(made({ title: 'Thimble', place: 'Shed' }), [], { id: 'gm', isGM: true })
  assert.match(html, /<li [^>]*display:flex[\s\S]*Thimble[\s\S]*Change<\/button><button[^>]*>Delete[\s\S]*<\/li>[\s\S]*New Mission/)
})

test('the place is picked from the hotspot names, each once', () => {
  const spot = name => ({ flags: { underfoot: { hotspot: { name } } } })
  const html = placeOptions([{ drawings: { contents: [spot('Shed'), {}, spot('Attic'), spot('Shed')] } }], 'Gone')
  assert.deepEqual([...html.matchAll(/>([^<]*)<\/option>/g)].map(m => m[1]), ['(no place)', 'Attic', 'Gone', 'Shed'])
  assert.match(html, /<optgroup label="Other">/)
  assert.match(html, /value="Gone" selected/)
})

test('places are grouped by floor; a Village takes the floor of the room around it', () => {
  const square = (name, x, size, link = '') => ({
    x, y: 0, shape: { type: 'p', width: size, height: size, points: [0, 0, size, 0, size, size, 0, size] },
    flags: { underfoot: { hotspot: { name, link } } },
  })
  const room = level => ({ documentName: 'JournalEntry', folder: { getFlag: () => level } })
  const drawings = [square('Shed', 0, 100, 'J.shed'), square('Attic', 200, 100, 'J.attic'), square('Splitlog', 10, 10), square('Nowhere', 900, 10)]
  const lookup = { resolve: link => room(link === 'J.shed' ? 'garden' : 'upstairs') }
  const html = placeOptions([{ drawings: { contents: drawings } }], '', lookup)
  assert.deepEqual([...html.matchAll(/label="([^"]*)"|>([^<]+)<\/option>/g)].map(m => m[1] ?? m[2]),
    ['(no place)', 'Upstairs', 'Attic', 'Garden', 'Shed', 'Splitlog', 'Other', 'Nowhere'])
})

test('a newly confirmed line joins the bottom of Confirmed, even after the GM has moved things', () => {
  let book = made({ title: 'Early', players: 2 }, { title: 'A', players: 1 }, { title: 'B', players: 1 })
  const [early, a, b] = book.missions
  const users = [user('sam', { [early.id]: 1, [a.id]: 2, [b.id]: 3 })]
  book = move(book, users, b.id, -1)
  assert.deepEqual(titles(schedule(book, users)), ['B', 'A', 'Early'])
  const kim = user('kim', { [early.id]: 9 })
  assert.deepEqual(titles(schedule(book, [...users, kim])), ['B', 'A', 'Early'])
  // Left and rejoined, it comes in at the bottom again.
  book = move(book, [...users, kim], early.id, -1)
  assert.deepEqual(titles(schedule(book, [...users, kim])), ['B', 'Early', 'A'])
  assert.deepEqual(titles(schedule(book, [...users, user('kim', { [early.id]: 20 })])), ['B', 'A', 'Early'])
})

test('a random Encounter goes on top, cannot be moved, and leaves when played', () => {
  let book = two()
  const [, cog] = book.missions
  const users = [user('sam', { [cog.id]: 1 })]
  book = addRandom(addRandom(book, { id: 'r0', title: 'Gust A', place: 'Shed', scene: 's' }), { id: 'r1', title: 'Gust B', place: 'Shed', scene: 't' })
  assert.deepEqual(titles(schedule(book, users)), ['Gust B', 'Gust A', 'Lost Cog'])
  assert.equal(move(book, users, cog.id, -1), book)
  assert.equal(move(book, users, 'r0', -1), book)
  assert.match(scheduleHtml(book, users, { id: 'gm', isGM: true }), /Gust B[\s\S]*Open map/)
  assert.doesNotMatch(panelRows(schedule(book, users), 'sam')[0].note, /Playing/)
  assert.equal(panelRows(schedule(book, users), 'sam')[0].mission, undefined)
  book = played(book, users, 'r1')
  assert.deepEqual(titles(schedule(book, users)), ['Gust A', 'Lost Cog'])
})

test('a place draws three cards: a Threat, a Threat modifier, and a Boon from a Twin or any', () => {
  const data = moduleData(load())
  const rooms = new Map(Object.entries(data.rooms))
  const places = ['Kitchen', 'Dining Room', 'Ensuite', 'Hall', 'Garage', 'Laundry', 'Eaves Storage', 'Office', 'Wood Pile', 'Backyard', 'Splitlog']
  const fits = (card, kind) => card.rooms.some(r => r === 'any' || r === kind || rooms.get(kind).includes(r))
  const seen = new Set()
  for (const place of places) {
    assert.ok(rooms.has(kindOf(place)), place)
    for (let turn = 0; turn < 40; turn++) {
      const { threat, modifier, boon } = randomDraw(data.cards, rooms, kindOf(place), `${place}/${turn}`)
      assert.ok(['creature', 'npc'].includes(threat.threat.kind), threat.name)
      assert.ok(!isModifier(threat))
      assert.ok(isModifier(modifier), modifier.name)
      assert.ok(fits(modifier, kindOf(place)))
      assert.equal(boon.side, 'boon')
      if (threat.twin != null) { assert.equal(boon.number, threat.twin); seen.add('threat') }
      else if (modifier.twin != null) { assert.equal(boon.number, modifier.twin); seen.add('modifier') }
      else { assert.ok(fits(boon, kindOf(place))); seen.add('random') }
    }
  }
  assert.deepEqual([...seen].sort(), ['modifier', 'random', 'threat'])
  assert.deepEqual(randomDraw(data.cards, rooms, 'kitchen', 'x'), randomDraw(data.cards, rooms, 'kitchen', 'x'))
  assert.deepEqual(cast({ who: ['Noble', 'Grain Weevil Swarm', 'Cat*'], effect: 'two Grain Weevil Swarms and a Noble' }),
    [{ name: 'Noble', count: 1, missing: false }, { name: 'Grain Weevil Swarm', count: 2, missing: false }, { name: 'Cat', count: 1, missing: true }])
})

test('the GM is whispered both cards; a Village keeps its map; XP is shared out', () => {
  const html = pageFor({ threat: { name: 'T', img: 'a.svg', text: 't', threat: { effect: 'e' } }, boon: { name: 'B', img: 'b.svg', text: 'b' } },
    [{ name: 'Noble', count: 2, missing: false }], 'Shed', x => x)
  assert.match(html, /a\.svg[\s\S]*b\.svg[\s\S]*2 × Noble[\s\S]*Boon to win: B/)
  const three = pageFor({ threat: { name: 'T', img: 'a.svg', threat: { effect: 'e' } }, modifier: { name: 'Gust', img: 'm.svg', threat: { effect: 'Blows them away.', who: ['Spy*'] } }, boon: { name: 'B', img: 'b.svg' } }, [], 'Shed', x => x)
  assert.match(three, /a\.svg[\s\S]*m\.svg[\s\S]*b\.svg[\s\S]*If it fires: Gust[\s\S]*Yours to use or not[\s\S]*\(Spy\)/)
  assert.deepEqual([isVillage('Splitlog'), isVillage('Kitchen')], [true, false])
  assert.deepEqual([shareOf(100, 3), shareOf(100, 0)], [33, 0])
  assert.deepEqual(slim({ key: 'k', name: 'n', img: 'i', text: 'long' }), { key: 'k', name: 'n', img: 'i' })
})

test('the random map: its own maps and the wall map by the turn; a Village keeps its scene; else the standard', () => {
  const wall = { name: 'Wallspace' }, standard = { name: 'Deck' }, a = { name: 'Kitchen' }, b = { name: 'Kitchen 2' }, village = { name: 'Splitlog' }
  assert.equal(chooseMap({ wall, standard }, 5), wall)
  assert.deepEqual([0, 1, 2, 3, 4].map(turn => chooseMap({ rooms: [a, b], wall, standard }, turn).name), ['Kitchen', 'Kitchen 2', 'Wallspace', 'Kitchen', 'Kitchen 2'])
  assert.equal(chooseMap({ place: village, wall, standard }, 3), village)
  assert.equal(chooseMap({ rooms: [a], place: a, wall, standard }, 1), wall)
  assert.equal(chooseMap({ standard }, 0), standard)
})

test('the challenge of an Encounter: each creature with its rating, and the XP in all', () => {
  assert.deepEqual([0.125, 0.25, 0.5, 1, 5].map(crText), ['1/8', '1/4', '1/2', '1', '5'])
  assert.deepEqual(challengeOf([
    { name: 'Ground Bee', count: 6, cr: 0.25, xp: 50, missing: false },
    { name: 'Cat', count: 1, cr: null, xp: 0, missing: true },
  ]), { text: '6 × Ground Bee (CR 1/4), 1 × Cat (no stat block)', xp: 300 })
})

test('one step each way: up doubles, down halves, and a lone creature cannot go down', () => {
  assert.deepEqual([1, 2, 3, 5, 6].map(n => scaled(n, -1)), [1, 1, 2, 3, 3])
  assert.deepEqual([1, 3, 6].map(n => scaled(n, 1)), [2, 6, 12])
  assert.equal(scaled(4, 0), 4)
  const list = [{ name: 'Bandit Captain', count: 1 }, { name: 'Bandit', count: 4 }]
  assert.deepEqual(scaleCreatures(list, -1).map(c => c.count), [1, 2])
  assert.deepEqual(scaleCreatures(list, 1).map(c => c.count), [2, 8])
  assert.equal(canReduce(list), true)
  assert.equal(canReduce([{ name: 'Noble', count: 1 }]), false)
  assert.equal(canReduce([{ name: 'Spy', count: 1 }, { name: 'Thug', count: 1 }]), false)
})

test('a token set to a height follows it to that level', () => {
  const levels = [{ id: 'a', bottom: 0, top: 20 }, { id: 'b', bottom: 20, top: 30 }, { id: 'c', bottom: 30, top: 40 }, { id: 'd', bottom: 40, top: 50 }]
  assert.deepEqual([0, 19, 20, 35, 40, 49, 60, -5].map(e => levelAt(levels, e).id), ['a', 'a', 'b', 'c', 'd', 'd', 'd', 'a'])
  assert.equal(levelAt([], 5), null)
  assert.equal(levelAt(levels, NaN), null)
})
