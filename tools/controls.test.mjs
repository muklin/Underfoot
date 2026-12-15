// node --test tools/controls.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { holder, isWasd, keyOf, numpadCodes } from '../foundry-module/underfoot/scripts/controls-logic.mjs'

test('numpad 8, 2, 4, 6 are W, S, A, D', () => {
  assert.deepEqual(numpadCodes({ code: 'Numpad8' }), ['KeyW'])
  assert.deepEqual(numpadCodes({ code: 'Numpad2' }), ['KeyS'])
  assert.deepEqual(numpadCodes({ code: 'Numpad4' }), ['KeyA'])
  assert.deepEqual(numpadCodes({ code: 'Numpad6' }), ['KeyD'])
})

test('numpad 7, 9, 1, 3 are two move keys held together', () => {
  assert.deepEqual(numpadCodes({ code: 'Numpad7' }), ['KeyW', 'KeyA'])
  assert.deepEqual(numpadCodes({ code: 'Numpad9' }), ['KeyW', 'KeyD'])
  assert.deepEqual(numpadCodes({ code: 'Numpad1' }), ['KeyS', 'KeyA'])
  assert.deepEqual(numpadCodes({ code: 'Numpad3' }), ['KeyS', 'KeyD'])
})

test('arrows, letters, the numpad centre and modified numpad keys are left alone', () => {
  assert.equal(numpadCodes({ code: 'ArrowUp' }), null)
  assert.equal(numpadCodes({ code: 'KeyW' }), null)
  assert.equal(numpadCodes({ code: 'Numpad5' }), null)
  assert.equal(numpadCodes({ code: 'Numpad8', ctrlKey: true }), null)
  assert.equal(numpadCodes({ code: 'Numpad8', altKey: true }), null)
})

test('a plain W, A, S or D press is caught; with a modifier it is another shortcut', () => {
  assert.equal(isWasd({ code: 'KeyW' }), true)
  assert.equal(isWasd({ code: 'KeyD', shiftKey: true }), false)
  assert.equal(isWasd({ code: 'KeyA', ctrlKey: true }), false)
  assert.equal(isWasd({ code: 'ArrowUp' }), false)
})

test('a held numpad key sends its move keys once, then repeats; release frees them', () => {
  const h = holder()
  assert.deepEqual(h.down('Numpad8', ['KeyW']), [['KeyW', false]])
  assert.deepEqual(h.down('Numpad8', ['KeyW']), [['KeyW', true]])
  assert.deepEqual(h.up('Numpad8'), ['KeyW'])
  assert.equal(h.size, 0)
})

test('two numpad keys that share a move key release it only when both are up', () => {
  const h = holder()
  h.down('Numpad8', ['KeyW'])
  assert.deepEqual(h.down('Numpad7', ['KeyW', 'KeyA']), [['KeyW', true], ['KeyA', false]])
  assert.deepEqual(h.up('Numpad8'), [])
  assert.deepEqual(h.up('Numpad7').sort(), ['KeyA', 'KeyW'])
  assert.equal(h.size, 0)
})

test('each move key has its letter', () => {
  assert.equal(keyOf('KeyW'), 'w')
  assert.equal(keyOf('KeyD'), 'd')
})
