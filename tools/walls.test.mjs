// node --test tools/walls.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { joinedUpdates } from '../foundry-module/underfoot/scripts/walls-logic.mjs'

// a line a-b-c-d: points 0,0 10,0 20,5 30,5 40,5
const line = [
  { id: 'a', c: [0, 0, 10, 0], levels: ['L1'] },
  { id: 'b', c: [10, 0, 20, 5], levels: ['L1'] },
  { id: 'c', c: [20, 5, 30, 5], levels: ['L1'] },
  { id: 'd', c: [30, 5, 40, 5], levels: ['L1'] },
]
const move = (id, old, now, levels = ['L1']) => ({ id, old, now, levels })

test('one wall dragged by one end: the wall touching that end follows', () => {
  const up = joinedUpdates({ moves: [move('a', [0, 0, 10, 0], [0, 0, 12, 3])], others: line })
  assert.deepEqual(up, [{ _id: 'b', c: [12, 3, 20, 5] }])
})

test('a selection dragged: the two walls at the ends of it follow, the inside is left to the drag', () => {
  const up = joinedUpdates({
    moves: [move('b', [10, 0, 20, 5], [15, 10, 25, 15]), move('c', [20, 5, 30, 5], [25, 15, 35, 15])],
    others: line,
  })
  assert.deepEqual(up, [{ _id: 'a', c: [0, 0, 15, 10] }, { _id: 'd', c: [35, 15, 40, 5] }])
})

test('nothing moved: no follow-ups', () => {
  assert.deepEqual(joinedUpdates({ moves: [move('a', [0, 0, 10, 0], [0, 0, 10, 0])], others: line }), [])
})

test('a wall on another level at the same point stays', () => {
  const up = joinedUpdates({ moves: [move('a', [0, 0, 10, 0], [0, 0, 12, 3], ['L2'])], others: line })
  assert.deepEqual(up, [])
})

test('a wall with both ends on the moved point follows at both', () => {
  const up = joinedUpdates({
    moves: [move('a', [0, 0, 10, 0], [0, 0, 12, 3], [])],
    others: [{ id: 'z', c: [10, 0, 10, 0], levels: [] }],
  })
  assert.deepEqual(up, [{ _id: 'z', c: [12, 3, 12, 3] }])
})
