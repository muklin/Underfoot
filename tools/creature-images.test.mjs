import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { CREDITS, IMAGES, PICKS, RECORDS, allowed, credits, pictured, slug } from './creature-images.mjs'

const picks = JSON.parse(readFileSync(PICKS, 'utf8'))
const records = JSON.parse(readFileSync(RECORDS, 'utf8'))
const names = pictured.map(c => c.name).sort()

test('every creature has one pick and one credit', () => {
  assert.deepEqual(Object.keys(picks).sort(), names)
  assert.deepEqual(Object.keys(records).sort(), names)
  for (const name of names) assert.equal(records[name].file, picks[name].file, name)
})

test('no photo is shared between creatures', () => {
  assert.equal(new Set(names.map(n => picks[n].file)).size, names.length)
})

test('every licence is on the allowed list', () => {
  for (const name of names) assert.ok(allowed(records[name].licence), `${name}: ${records[name].licence}`)
  for (const bad of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'Fair use', '']) assert.ok(!allowed(bad), bad)
})

test('portraits and tokens are on disk', () => {
  for (const name of names) {
    for (const folder of ['portrait', 'token']) {
      assert.ok(existsSync(resolve(IMAGES, folder, `${slug(name)}.webp`)), `${folder} for ${name}`)
    }
  }
})

test('credits page is current', () => {
  assert.equal(readFileSync(CREDITS, 'utf8').replace(/\r\n/g, '\n'), credits(records))
})
