// node --test tools/module.test.mjs   (after: node tools/build-module.mjs)

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardPicture, moduleData, wrap } from './build-module.mjs'
import { load } from './deck.mjs'
import { fakeFoundry } from './fake-foundry.mjs'
import { apply, arrivals, can, newState, order, placeOf, unlocked } from '../foundry-module/underfoot-cards/scripts/table.mjs'

const rooms = new Map([['pantry', ['food']], ['shed', ['wet']]])
const card = (id, side, where = 'any') => ({ key: `${id}:${side}`, side, name: `${side} ${id}`, rooms: [where], text: 't' })
const ids = ['a', 'b', 'c', 'd', 'e', 'f']
const catalog = ids.flatMap(id => [card(id, 'boon'), card(id, 'threat')])

// A table that applies each action to itself.
function table(cards = catalog, place = 'deck') {
  const t = {
    cards: new Map(cards.map(c => [c.key, c])), rooms, where: {}, state: newState(),
    take(result) {
      for (const { key, to } of result.moves) this.where[key] = to
      this.state = JSON.parse(JSON.stringify(result.state))
      return result
    },
    do(action, args, user, isGM) { return this.take(apply(this, action, args, user, isGM)) },
    in(where) { return [...this.cards.keys()].filter(key => placeOf(this, key) === where) },
  }
  t.take(arrivals(t, place))
  return t
}
const move = (t, keys, to, extra) => t.do('move', { keys: [keys].flat(), to, ...extra })
const keys = list => list.map(c => c.key)
const started = seed => {
  const t = table()
  t.do('start', { seed, players: 4 })
  return t
}

test('new cards go to the Deck or the reserve, once', () => {
  assert.equal(table().in('deck').length, 12)
  const t = table(catalog, 'reserve')
  assert.equal(t.in('reserve').length, 12)
  assert.equal(t.take(arrivals(t, 'deck')).count, 0)
  t.cards.set('g:boon', card('g', 'boon'))
  assert.equal(t.take(arrivals(t, 'deck')).count, 1)
  assert.deepEqual(t.in('deck'), ['g:boon'])
})

test('starting Threats come from the Deck, once, by seed', () => {
  const t = started('s')
  assert.equal(t.in('stack').length, 4)
  assert.ok(t.in('stack').every(k => k.endsWith(':threat')))
  assert.throws(() => t.do('start', { seed: 's', players: 4 }), /already/)
  assert.deepEqual(started('s').in('stack'), t.in('stack'))
  assert.ok(new Set([1, 2, 3, 4, 5].map(n => started(`s${n}`).in('stack').join())).size > 1)
  const short = table()
  move(short, ['a:threat', 'b:threat', 'c:threat'], 'reserve')
  assert.throws(() => short.do('start', { seed: 's', players: 4 }), /not enough/)
})

test('a reserve card joins the Deck, and a Deck card the stack, by name or key', () => {
  const t = table(catalog, 'reserve')
  move(t, 'boon a', 'deck')
  assert.equal(placeOf(t, 'a:boon'), 'deck')
  move(t, 'a:boon', 'stack')
  assert.equal(placeOf(t, 'a:boon'), 'stack')
  assert.throws(() => move(t, 'a:boon', 'stack'), /already there/)
  assert.throws(() => move(t, 'nothing', 'deck'), /no card/)
  assert.throws(() => move(t, 'a:boon', 'moon'), /no place/)
})

test('an added card leaves the others in order; "top" comes first', () => {
  const t = started('s')
  const before = keys(order(t))
  move(t, 'a:boon', 'stack')
  assert.deepEqual(keys(order(t)).filter(k => k !== 'a:boon'), before)
  move(t, 'b:boon', 'stack', { top: true })
  move(t, 'c:boon', 'stack', { top: true })
  assert.deepEqual(keys(order(t)).slice(0, 2), ['c:boon', 'b:boon'])
})

test('a card that comes back gets a fresh place', () => {
  const t = started('s')
  move(t, catalog.filter(c => c.side === 'boon').map(c => c.key), 'stack')
  const places = new Set()
  for (let i = 0; i < 20; i++) {
    places.add(keys(order(t)).indexOf('a:boon'))
    move(t, 'a:boon', 'discard')
    move(t, 'a:boon', 'stack')
  }
  assert.ok(places.size > 1)
})

test('a draw takes the next fitting card to the discard', () => {
  assert.throws(() => table().do('draw', {}), /seed/)
  const t = table([...catalog, card('wet', 'boon', 'wet'), card('dry', 'boon', 'pantry')])
  t.do('start', { seed: 's', players: 4 })
  move(t, ['wet:boon', 'dry:boon'], 'stack', { top: true })
  assert.equal(t.do('draw', { room: 'pantry' }).card.key, 'dry:boon')
  assert.equal(placeOf(t, 'dry:boon'), 'discard')
  while (t.in('stack').length) t.do('draw', {})
  assert.throws(() => t.do('draw', {}), /no card/)
})

test('a Pair goes straight into the stack; a Player has one until the Gamemaster resets it', () => {
  const t = table()
  move(t, 'f:boon', 'reserve')
  assert.throws(() => t.do('pick', { boon: 'f:boon', threat: 'a:threat' }, 'sam'), /not in the Deck/)
  assert.throws(() => t.do('pick', { boon: 'a:threat', threat: 'a:boon' }, 'sam'), /one Boon/)
  t.do('pick', { boon: 'a:boon', threat: 'b:threat' }, 'sam')
  assert.deepEqual(t.in('stack').sort(), ['a:boon', 'b:threat'])
  assert.throws(() => t.do('pick', { boon: 'c:boon', threat: 'c:threat' }, 'sam'), /already picked your pair/)
  t.do('pick', { boon: 'c:boon', threat: 'c:threat' }, 'kim')
  assert.equal(t.in('stack').length, 4)
  // One Player is reset, the other is not.
  t.do('reset', { userId: 'sam' })
  t.do('pick', { boon: 'd:boon', threat: 'd:threat' }, 'sam')
  assert.throws(() => t.do('pick', { boon: 'e:boon', threat: 'e:threat' }, 'kim'), /already picked your pair/)
  assert.throws(() => t.do('reset', { userId: 'nobody' }), /no Pair/)
  t.do('reset', { all: true })
  assert.deepEqual(t.state.pairs, {})
  t.do('pick', { boon: 'e:boon', threat: 'e:threat' }, 'kim')
  assert.equal(t.in('stack').length, 8)
})

test('entering a Room adds one of its Threats from the reserve to the Deck', () => {
  const t = table([...catalog, card('sink', 'threat', 'pantry'), card('puddle', 'threat', 'wet')], 'reserve')
  assert.throws(() => t.do('enter', { room: 'pantry' }), /seed/)
  move(t, ['a:threat', 'b:threat', 'c:threat'], 'deck')
  t.do('start', { seed: 's', players: 2 })
  assert.throws(() => t.do('enter', { room: '' }), /choose a Room/)
  assert.throws(() => t.do('enter', { room: 'moon' }), /unknown room/)
  // A card for anywhere is not "of that Room".
  assert.equal(t.do('enter', { room: 'pantry' }).card.key, 'sink:threat')
  assert.equal(placeOf(t, 'sink:threat'), 'deck')
  assert.equal(placeOf(t, 'puddle:threat'), 'reserve')
  assert.equal(t.do('enter', { room: 'shed' }).card.key, 'puddle:threat')
  // Nothing left for the Room: nothing added, and nothing to undo.
  const history = t.state.history.length
  assert.equal(t.do('enter', { room: 'pantry' }).card, null)
  assert.equal(t.state.history.length, history)
  // Undo returns the card to the reserve.
  t.do('undo')
  assert.equal(placeOf(t, 'puddle:threat'), 'reserve')
})

test('the Encounter draw: Twin or next card, then what is in and what is out', () => {
  const numbered = (n, id, side, where = 'any', twin) => ({ ...card(id, side, where), number: n, twin })
  const cards = [
    numbered(1, 'torch', 'boon', 'any', 2), numbered(2, 'dark', 'threat', 'any', 1),
    numbered(3, 'ant', 'threat'), numbered(4, 'bug', 'threat'), numbered(5, 'sink', 'threat', 'pantry'),
    numbered(6, 'jar', 'boon'), numbered(7, 'pin', 'boon'), numbered(8, 'start', 'threat'),
  ]
  const fresh = () => {
    const t = table(cards)
    t.do('start', { seed: 's', players: 1 })
    return t
  }
  const top = (t, ...ks) => move(t, ks, 'stack', { top: true })
  const names = list => list.map(c => c.key)

  // A Twin comes from the Deck as the second card; a Boon with a Threat are both in.
  let t = fresh()
  top(t, 'torch:boon')
  let r = t.do('encounter', { room: 'pantry' })
  assert.deepEqual(names(r.drawn), ['torch:boon', 'dark:threat'])
  assert.deepEqual(names(r.kept), ['torch:boon', 'dark:threat'])
  assert.deepEqual([placeOf(t, 'torch:boon'), placeOf(t, 'dark:threat')], ['discard', 'discard'])

  // No Twin: the next card. Two Threats for anywhere are out: nothing remains.
  t = fresh()
  top(t, 'ant:threat', 'bug:threat')
  r = t.do('encounter', { room: 'pantry' })
  assert.deepEqual(names(r.drawn), ['ant:threat', 'bug:threat'])
  assert.deepEqual(r.kept, [])
  assert.deepEqual([placeOf(t, 'ant:threat'), placeOf(t, 'bug:threat')], ['discard', 'discard'])

  // Two of a side: only the one that names the Room stays.
  t = fresh()
  top(t, 'sink:threat', 'ant:threat')
  assert.deepEqual(names(t.do('encounter', { room: 'pantry' }).kept), ['sink:threat'])
  t = fresh()
  top(t, 'sink:threat', 'ant:threat')
  assert.deepEqual(t.do('encounter', { room: 'shed' }).kept, [])

  // A Twin that is not in the Deck counts as no Twin.
  t = fresh()
  move(t, 'dark:threat', 'reserve')
  top(t, 'torch:boon', 'jar:boon')
  assert.deepEqual(names(t.do('encounter', { room: 'shed' }).drawn), ['torch:boon', 'jar:boon'])

  assert.throws(() => t.do('encounter', { room: '' }), /choose a Room/)
  assert.throws(() => table(cards).do('encounter', { room: 'pantry' }), /seed/)
})

test('a Gamemaster may add Pairs without limit', () => {
  const t = table()
  t.do('pick', { boon: 'a:boon', threat: 'a:threat' }, 'gm', true)
  t.do('pick', { boon: 'b:boon', threat: 'b:threat' }, 'gm', true)
  assert.equal(t.in('stack').length, 4)
  assert.deepEqual(t.state.pairs, {})
})

test('undo steps back through moves, Pairs and the start', () => {
  const t = table()
  t.do('start', { seed: 's', players: 4 })
  t.do('pick', { boon: 'a:boon', threat: t.in('deck').find(k => k.endsWith('threat')) }, 'sam')
  t.do('draw', {})
  t.do('undo')
  assert.equal(t.in('stack').length, 6)
  t.do('undo')
  assert.equal(t.in('stack').length, 4)
  assert.equal(t.state.pairs.sam, undefined)
  t.do('pick', { boon: 'a:boon', threat: t.in('deck').find(k => k.endsWith('threat')) }, 'sam')
  t.do('undo')
  t.do('undo')
  assert.equal(t.state.started, false)
  assert.equal(t.in('deck').length, 12)
  assert.throws(() => t.do('undo'), /nothing/)
})

test('undo refuses when the cards have moved by hand', () => {
  const t = table()
  move(t, 'a:boon', 'stack')
  t.where['a:boon'] = 'discard'
  assert.throws(() => t.do('undo'), /moved since/)
})

test('only a Boon goes into a hand', () => {
  const t = table()
  assert.throws(() => move(t, ['a:boon', 'a:threat'], 'hand:sam'), /only a Boon/)
  assert.equal(t.in('hand:sam').length, 0)
  // A Threat already in a hand can be taken out, and undo leaves it out.
  t.where['a:threat'] = 'hand:sam'
  move(t, 'a:threat', 'deck')
  t.do('undo')
  assert.equal(t.in('hand:sam').length, 0)
})

test('the GM may keep a Threat in their own hand; no one else may', () => {
  const t = table()
  t.do('move', { keys: ['a:threat', 'a:boon'], to: 'hand:gm' }, 'gm', true)
  assert.deepEqual(t.in('hand:gm').sort(), ['a:boon', 'a:threat'])
  assert.throws(() => t.do('move', { keys: ['a:threat'], to: 'hand:sam' }, 'gm', true), /only a Boon/)
  assert.throws(() => t.do('move', { keys: ['a:threat'], to: 'hand:gm' }, 'sam', false), /only a Boon/)
  assert.throws(() => t.do('move', { keys: ['a:threat'], to: 'hand:sam' }, 'sam', false), /only a Boon/)
})

test('a Boon in a defeated Encounter goes to the chosen Player\'s hand, once', () => {
  const numbered = (n, id, side, twin) => ({ ...card(id, side), number: n, twin })
  const t = table([numbered(1, 'torch', 'boon', 2), numbered(2, 'dark', 'threat', 1), numbered(3, 'start', 'threat')])
  t.do('start', { seed: 's', players: 1 })
  move(t, 'torch:boon', 'stack', { top: true })
  t.do('encounter', { room: 'pantry' })
  assert.deepEqual(t.state.won, ['torch:boon'])
  assert.throws(() => t.do('award', { key: 'torch:boon' }), /choose a Player/)
  assert.throws(() => t.do('award', { key: 'dark:threat', userId: 'sam' }), /not in the last Encounter/)
  t.do('award', { key: 'torch:boon', userId: 'sam' })
  assert.deepEqual([placeOf(t, 'torch:boon'), t.state.won], ['hand:sam', []])
  assert.throws(() => t.do('award', { key: 'torch:boon', userId: 'kim' }), /not in the last Encounter/)
  t.do('undo')
  assert.deepEqual([placeOf(t, 'torch:boon'), t.state.won], ['discard', ['torch:boon']])
  t.do('undo')
  assert.deepEqual([placeOf(t, 'torch:boon'), t.state.won], ['stack', []])
  assert.ok(!can('award', { isGM: false, who: 'all' }))
})

test('who may do what', () => {
  const player = { isGM: false, who: 'gm' }
  assert.ok(can('pick', player))
  assert.ok(!can('draw', player) && !can('move', player))
  assert.ok(can('draw', { ...player, who: 'all' }) && can('move', { ...player, who: 'all' }))
  for (const action of ['start', 'accept', 'return', 'undo']) assert.ok(!can(action, { ...player, who: 'all' }))
  for (const action of ['draw', 'move', 'start', 'accept', 'return', 'undo']) assert.ok(can(action, { isGM: true }))
})

test('every card picture holds its text', () => {
  const deck = load()
  for (const each of deck.cards) {
    const svg = cardPicture(each, deck.rooms)
    const lowest = Math.max(...[...svg.matchAll(/ y="([\d.]+)"/g)].map(m => Number(m[1])))
    assert.ok(lowest <= 660, `${each.name} runs to ${lowest}`)
    for (const line of svg.matchAll(/font-size="28"[^>]*>([^<]*)</g)) assert.ok(line[1].length <= 40)
  }
  assert.deepEqual(wrap('one two three', 7), ['one two', 'three'])
  assert.match(cardPicture(card('<', 'boon'), rooms), /&lt;/)
  assert.equal(moduleData(deck).cards.length, deck.cards.length)
})

test('in Foundry: set up, move cards through every place, Players ask the Gamemaster', async () => {
  const world = fakeFoundry()
  await import('../foundry-module/underfoot-cards/scripts/module.mjs')
  const { readTable, loadData } = await import('../foundry-module/underfoot-cards/scripts/store.mjs')
  const { request, setup } = await import('../foundry-module/underfoot-cards/scripts/module.mjs')
  const { handHtml, openManager, openPick } = await import('../foundry-module/underfoot-cards/scripts/windows.mjs')
  const { api } = (world.run('init'), world.module)
  world.run('ready')
  const data = await loadData()
  const now = () => readTable(data)
  const count = place => [...now().cards.keys()].filter(k => placeOf(now(), k) === place).length
  const total = data.cards.length

  assert.equal(await setup('reserve'), total)
  assert.equal(count('reserve'), total)
  await api.addToDeck(data.cards.map(c => c.key))
  assert.equal(count('deck'), total)
  await request('start', { seed: 's', players: 4 })
  assert.equal(count('stack'), 4)
  assert.equal(await setup('deck'), 0)
  // Deck, stack and discard, and an empty hand for each of the two Players.
  assert.equal(world.world.contents.length, 5)
  const hands = world.world.contents.filter(s => s.type === 'hand')
  assert.deepEqual(hands.map(h => h.name).sort(), ['Hand: Kim', 'Hand: Sam'])
  assert.ok(hands.every(h => h.cards.contents.length === 0))
  assert.ok(hands.every(h => h.ownership.default === 0 && Object.values(h.ownership).filter(v => v === 3).length === 1))

  // Every route between places.
  const one = 'Honey Drop'
  const key = data.cards.find(c => c.name === one).key
  for (const place of ['stack', 'discard', 'hand:sam', 'stack', 'deck', 'reserve', 'stack', 'reserve',
    'discard', 'deck', 'hand:kim', 'hand:sam', 'reserve', 'hand:kim', 'deck', 'discard', 'stack']) {
    await api.move(one, place)
    assert.equal(placeOf(now(), key), place, `to ${place}`)
  }
  const copies = world.world.contents.flatMap(s => s.cards.contents
    .filter(c => c.getFlag('underfoot-cards', 'key') === key && !(s.type === 'deck' && c.drawn)))
  assert.equal(copies.length, 1)
  await request('undo')
  assert.equal(placeOf(now(), key), 'discard')

  await api.addToStack(one, { top: true })
  assert.equal((await api.draw()).name, one)
  assert.deepEqual(world.chat.at(-1).whisper, ['gm'])
  await api.draw({ showAll: true })
  assert.deepEqual(world.chat.at(-1).whisper, [])

  // A Player's request arrives over the socket.
  const ask = async (action, args, from) => {
    await world.deliver({ type: 'request', id: 'x', action, args }, from)
    const reply = world.sent.at(-1)
    assert.deepEqual(reply.to, { recipients: [from] })
    return reply.message
  }
  assert.match((await ask('draw', {}, 'sam')).error, /may not/)
  assert.match((await ask('start', {}, 'sam')).error, /may not/)
  await game.settings.set('underfoot-cards', 'who', 'all')
  assert.ok((await ask('draw', {}, 'sam')).result.name)
  assert.match((await ask('undo', {}, 'sam')).error, /may not/)

  // A Pair goes straight in, and the Gamemaster alone is told who added it.
  const free = side => data.cards.find(c => c.side === side && placeOf(now(), c.key) === 'deck' && (side === 'threat' || unlocked(c, 1))).key
  // A rare Boon waits for the party's level.
  const rare = data.cards.find(c => c.name === 'Rusted Key').key
  await api.addToDeck(rare).catch(() => {})
  assert.match((await ask('pick', { boon: rare, threat: free('threat'), level: 20 }, 'kim')).error, /too powerful/)
  const before = count('stack')
  assert.equal((await ask('pick', { boon: free('boon'), threat: free('threat') }, 'kim')).error, undefined)
  assert.equal(count('stack'), before + 2)
  assert.deepEqual(world.chat.at(-1).whisper, ['gm'])
  assert.match(world.chat.at(-1).content, /Kim added a Pair/)
  assert.match((await ask('pick', { boon: free('boon'), threat: free('threat') }, 'kim')).error, /already picked your pair/)
  assert.match((await ask('reset', { userId: 'kim' }, 'kim')).error, /may not/)

  // Playing a Boon: out of the hand into the Discard, and its item onto the Player's character.
  const samActor = await Actor.implementation.create({ name: 'Sam', type: 'character', ownership: { sam: 3 } })
  world.users.get('sam').character = samActor
  const boonName = 'Honey Drop'
  const boonKey = data.cards.find(c => c.name === boonName).key
  world.items.set('honey', {
    name: boonName, folder: { name: 'Underfoot Boons' },
    toObject: () => ({ _id: 'x', name: boonName, type: 'consumable', folder: 'f', ownership: {}, system: { quantity: 1 } }),
  })
  await api.move(boonKey, 'hand:sam')
  assert.match((await ask('play', { key: boonKey }, 'kim')).error, /not in your hand/)
  assert.equal((await ask('play', { key: boonKey }, 'sam')).error, undefined)
  assert.equal(placeOf(now(), boonKey), 'discard')
  assert.deepEqual(samActor.items.map(i => i.name), [boonName])
  assert.equal(samActor.items[0]._id, undefined)
  assert.deepEqual(world.chat.at(-1).whisper.sort(), ['gm', 'sam'])
  // A Boon with no item stays in the hand. A Threat cannot be played.
  const bare = data.cards.find(c => c.side === 'boon' && c.name !== boonName).key
  await api.move(bare, 'hand:sam')
  assert.match((await ask('play', { key: bare }, 'sam')).error, /no item called/)
  assert.equal(placeOf(now(), bare), 'hand:sam')
  const bad = data.cards.find(c => c.side === 'threat' && placeOf(now(), c.key) === 'deck').key
  await assert.rejects(async () => api.move(bad, 'hand:sam'), /only a Boon/)
  assert.equal(placeOf(now(), bad), 'deck')
  assert.match((await ask('play', { key: bad }, 'sam')).error, /only a Boon/)
  // An event card makes no item: chat says what happens.
  const phone = data.cards.find(c => c.name === 'Ringing Phone').key
  await api.move(phone, 'hand:sam')
  assert.equal((await ask('play', { key: phone }, 'sam')).result.item, false)
  assert.equal(placeOf(now(), phone), 'discard')
  assert.equal(samActor.items.length, 1)
  assert.match(world.chat.at(-1).content, /Household member/)
  const spare = data.cards.find(c => c.side === 'boon' && c.name !== boonName && c.key !== bare && placeOf(now(), c.key) === 'deck').key
  await api.move(spare, 'hand:sam')
  // The hand as a fan: a card each, tilted from the middle, no numbers; an empty hand draws nothing.
  const fan = handHtml(now(), 'sam')
  assert.equal((fan.match(/class="uf-card"/g) ?? []).length, 2)
  assert.match(fan, /data-side="boon"/)
  assert.equal((fan.match(/class="big"/g) ?? []).length, 2)
  assert.match(fan, /--r:-2\.5/)
  assert.doesNotMatch(fan, /#\d/)
  assert.equal(handHtml(now(), 'kim'), '')

  // Awarding goes through the Gamemaster's screen only, to a Player.
  assert.match((await ask('award', { key: bare, userId: 'sam' }, 'sam')).error, /may not/)
  await assert.rejects(async () => api.award(bare, 'gm'), /choose a Player/)

  // Windows build for each kind of person.
  for (const who of ['gm', 'sam', 'kim']) {
    game.user = world.users.get(who)
    await openPick()
    await openManager()
  }
  game.user = world.users.get('kim')
  await openPick()
  assert.match([...world.windows].find(w => !('tab' in w)).shown, /already picked your pair/)
  game.user = world.users.get('gm')
  assert.deepEqual(world.warnings, [])

  // Every tab builds. The stack and history are the Gamemaster's; history never says who picked.
  const manager = [...world.windows].find(w => 'tab' in w)
  const show = async (who, tab) => {
    game.user = world.users.get(who)
    manager.tab = tab
    await manager.render()
    return manager.shown
  }
  for (const tab of ['reserve', 'deck', 'stack', 'discard', 'hand', 'table']) {
    assert.ok((await show('gm', tab)).includes(`data-tab="${tab}" class="on"`), tab)
  }
  assert.match(await show('gm', 'stack'), /data-side=/)
  // The Table tab says who has a Pair in play, with a button to reset them; the history never does.
  const table = await show('gm', 'table')
  assert.match(table, /Pairs in play/)
  assert.match(table, /data-action="enter"/)
  assert.match(table, /data-action="reset" data-id="kim"/)
  const latest = table.split('<ol class="cards"><li>')[1].split('</li>')[0]
  assert.match(latest, /→/)
  assert.doesNotMatch(latest, /Kim/)
  // Cards are shown by name, with their Twin by name; no numbers.
  assert.doesNotMatch(await show('gm', 'deck'), /#\d/)
  assert.match(await show('gm', 'deck'), /Twin: /)
  // The Player can add another once the Gamemaster resets them.
  await request('reset', { userId: 'kim' })
  assert.equal((await ask('pick', { boon: free('boon'), threat: free('threat') }, 'kim')).error, undefined)
  assert.doesNotMatch(await show('sam', 'stack'), /data-side=/)
  assert.doesNotMatch(await show('sam', 'table'), /data-action="undo"/)
  game.user = world.users.get('gm')

  const controls = { tokens: { tools: {} } }
  world.run('getSceneControlButtons', controls)
  assert.deepEqual(Object.keys(controls.tokens.tools), ['underfootPick', 'underfootHand', 'underfootCards'])

  // A Player who joins later gets a hand too.
  world.users.set('lee', { id: 'lee', name: 'Lee', isGM: false, active: true })
  world.run('createUser')
  await new Promise(done => setTimeout(done, 50))
  assert.ok(world.world.contents.some(s => s.type === 'hand' && s.name === 'Hand: Lee'))

  // With no Gamemaster connected, a Player is told so.
  game.user = world.users.get('sam')
  world.users.get('gm').active = false
  await assert.rejects(api.draw(), /Gamemaster must be connected/)
})
