// node --test tools/vote.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { askVote, ballots, closeVote, emptyBook, leaders, removePitch, savePitch, startVote, tally } from '../foundry-module/underfoot/scripts/vote-logic.mjs'

const stocked = (...titles) => titles.reduce((book, title) => savePitch(book, { title }), emptyBook())
const mark = (id, choice, poll, isGM = false) => ({ id, isGM, mark: choice && { poll, choice } })

test('Pitches are added, changed and removed; a title is required', () => {
  let book = stocked('Beekeeper', 'Lost Cog')
  book = savePitch(book, { id: 'p1', title: ' Beekeeper ', text: 'Smoke at the hive.' })
  assert.deepEqual(book.pitches[0], { id: 'p1', title: 'Beekeeper', text: 'Smoke at the hive.' })
  assert.throws(() => savePitch(book, { title: ' ' }), /title/)
  assert.deepEqual(removePitch(book, 'p1').pitches.map(p => p.title), ['Lost Cog'])
})

test('a vote needs two ticked Pitches, and only one runs at a time', () => {
  const book = stocked('A', 'B', 'C')
  assert.throws(() => startVote(book, {}, ['p1'], false), /two/)
  const { vote } = startVote(book, {}, ['p1', 'p3'], true)
  assert.deepEqual([vote.status, vote.open, vote.options.map(o => o.title)], ['voting', true, ['A', 'C']])
  assert.throws(() => startVote(book, vote, ['p1', 'p2'], false), /already/)
})

test('one vote each: only Players, only this vote, only its options', () => {
  const { vote } = startVote(stocked('A', 'B', 'C'), {}, ['p1', 'p2'], false)
  const made = ballots(vote, [
    mark('sam', 'p1', vote.id), mark('kim', 'p1', vote.id), mark('lee', 'p3', vote.id),
    mark('old', 'p2', 'v0'), mark('gm', 'p2', vote.id, true), mark('new', null),
  ])
  assert.deepEqual(made, { sam: 'p1', kim: 'p1' })
  assert.deepEqual(tally(vote, made), { p1: 2, p2: 0 })
})

test('the winner leaves the list; losers stay', () => {
  const { book, vote } = startVote(stocked('A', 'B', 'C'), {}, ['p1', 'p2'], false)
  const result = closeVote(book, vote, { sam: 'p2' })
  assert.deepEqual([result.vote.status, result.vote.winner, result.vote.counts], ['done', 'p2', { p1: 0, p2: 1 }])
  assert.deepEqual(result.book.pitches.map(p => p.title), ['A', 'C'])
  assert.deepEqual(result.book.chosen.map(p => p.title), ['B'])
  assert.throws(() => closeVote(result.book, result.vote, {}), /no vote/)
})

test('the GM breaks a tie, among the tied only', () => {
  const { book, vote } = startVote(stocked('A', 'B', 'C'), {}, ['p1', 'p2', 'p3'], false)
  const made = { sam: 'p1', kim: 'p2' }
  assert.deepEqual(leaders(vote, made).map(o => o.id), ['p1', 'p2'])
  assert.deepEqual(closeVote(book, vote, made).tie.map(o => o.id), ['p1', 'p2'])
  assert.ok(closeVote(book, vote, made, 'p3').tie)
  assert.equal(closeVote(book, vote, made, 'p2').vote.winner, 'p2')
  // With no votes at all, every option is tied.
  assert.equal(leaders(vote, {}).length, 3)
})

test('in Foundry: the GM sends, a Player votes, the result is announced', async () => {
  const store = {}, chat = [], hooks = {}, warned = []
  const person = (id, isGM) => {
    const flags = {}
    return { id, name: id, isGM, getFlag: () => flags.vote, setFlag: async (_s, _k, value) => { flags.vote = value } }
  }
  const everyone = [person('gm', true), person('sam', false), person('kim', false)]
  const users = Object.assign([...everyone], { get: id => everyone.find(u => u.id === id) })
  Object.assign(globalThis, {
    game: { users, user: everyone[0], settings: { get: (_s, k) => store[k], set: async (_s, k, v) => { store[k] = v } } },
    foundry: { utils: { escapeHTML: text => text.replace(/</g, '&lt;') } },
    ui: { notifications: { warn: text => warned.push(text) } },
    ChatMessage: { implementation: { create: async m => chat.push(m) } },
    Hooks: { once: (n, f) => { hooks[n] = f }, on: (n, f) => { hooks[n] = f } },
  })
  const { ask, autoClose, cast, close, gmHtml, playerHtml, send } = await import('../foundry-module/underfoot/scripts/vote.mjs')

  store.pitches = stocked('Beekeeper', '<Lost Cog>')
  const view = { ticked: new Set(['p1']), open: false, tie: false }
  assert.match(gmHtml({}, store.pitches, {}, view), /Send to Players/)

  await send(['p1', 'p2'], false)
  await assert.rejects(cast('p1'), /does not vote/)
  game.user = users.get('sam')
  await cast('p2')
  const made = { sam: 'p2' }
  const ballot = playerHtml(store.vote, made, 'sam')
  assert.match(ballot, /Your vote/)
  assert.match(ballot, /&lt;Lost Cog>/)
  // A secret vote shows no names to Players; the GM sees them, and who has not voted.
  assert.doesNotMatch(ballot, /<small>sam/)
  assert.match(playerHtml({ ...store.vote, open: true }, made, 'kim'), /<small>sam/)
  assert.match(gmHtml(store.vote, store.pitches, made, view), /<small>sam[\s\S]*Not voted: kim/)

  game.user = users.get('gm')
  await close()
  assert.equal(store.vote.winner, 'p2')
  assert.match(chat[0].content, /Lost Cog/)
  assert.match(playerHtml(store.vote, {}, 'sam'), /\(won\)/)
  assert.deepEqual(store.pitches.pitches.map(p => p.title), ['Beekeeper'])
  game.user = users.get('sam')
  await assert.rejects(cast('p1'), /closed/)

  // It closes itself when every connected Player has voted; one who is away is not waited for.
  game.user = users.get('gm')
  await ask('Cross tonight?', false)
  users.get('sam').active = users.get('kim').active = true
  game.user = users.get('sam')
  await cast('yes')
  assert.equal(await autoClose(), null)
  users.get('kim').active = false
  game.user = users.get('gm')
  await autoClose()
  assert.deepEqual([store.vote.status, store.vote.winner], ['done', 'yes'])
  assert.deepEqual(warned, [])
})

test('a Yes/No question: ties go to the GM, and the Pitches are untouched', () => {
  const book = stocked('A', 'B')
  assert.throws(() => askVote(book, {}, ' ', false), /question/)
  const asked = askVote(book, {}, 'Cross tonight?', true)
  assert.deepEqual(asked.vote.options.map(o => o.title), ['Yes', 'No'])
  assert.throws(() => askVote(asked.book, asked.vote, 'Again?', true), /already/)
  assert.ok(closeVote(asked.book, asked.vote, {}).tie)
  const result = closeVote(asked.book, asked.vote, { sam: 'no' })
  assert.deepEqual([result.vote.winner, result.vote.counts], ['no', { yes: 0, no: 1 }])
  assert.deepEqual(result.book, asked.book)
})
