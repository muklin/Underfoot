// Creature photos from Wikimedia Commons.
//   node tools/creature-images.mjs      download missing photos, write credits
//   python tools/creature-tokens.py     cut portraits and tokens
// Picks: tools/creature-images.json. "file" is the Commons file name.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { creatures } from './creature-data.mjs'
import { magic } from './magic-data.mjs'
import { flora } from './flora-data.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const IMAGES = resolve(ROOT, 'docs/creatures/images')
export const PICKS = resolve(ROOT, 'tools/creature-images.json')
export const RECORDS = resolve(IMAGES, 'credits.json')
export const CREDITS = resolve(IMAGES, 'credits.md')
// Magical creatures with bundled art need no photo.
export const pictured = [...creatures, ...magic.filter(c => !c.art), ...flora]

const AGENT = 'household-creature-image-fetch/1.0 (hobby script)'
const WIDTHS = [1920, 1280, 960] // standard Commons thumbnail widths
const PAUSE = 2000 // between downloads, in milliseconds

// Accents drop off, so "Wētā" files as "weta".
export const slug = name => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, '-')
export const allowed = licence => /^(CC0|Public domain|CC BY(-SA)? \d\.\d( [a-z]{2})?)$/i.test(licence)

const plain = html => (html ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const cell = text => text.replace(/\|/g, '/')
const sleep = ms => new Promise(done => setTimeout(done, ms))

export function credits(records) {
  const out = [
    '# Picture credits',
    '',
    '*Written by `tools/creature-images.mjs`. Photos from Wikimedia Commons, cropped and resized. A changed copy of a "BY-SA" photo that gets shared carries the same licence.*',
    '',
    '| Creature | Photo | By | Licence |',
    '|---|---|---|---|',
  ]
  for (const c of pictured) {
    const r = records[c.name]
    if (!r) continue
    const licence = r.licenceUrl ? `[${r.licence}](${r.licenceUrl})` : r.licence
    out.push(`| ${c.name} | [${cell(r.file)}](${r.page}) | ${cell(r.author || 'not stated')} | ${licence} |`)
  }
  return `${out.join('\n')}\n`
}

async function get(url) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': AGENT } })
    if (response.ok) return response
    if (response.status !== 429 && response.status < 500) throw new Error(`${response.status} for ${url}`)
    await sleep((Number(response.headers.get('retry-after')) || 20 * attempt) * 1000)
  }
  throw new Error(`gave up on ${url}`)
}

// File name -> Commons details, 50 names to a request.
async function details(files, width) {
  const found = new Map()
  for (let i = 0; i < files.length; i += 50) {
    const query = new URLSearchParams({
      action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: String(width),
      titles: files.slice(i, i + 50).map(f => `File:${f}`).join('|'),
    })
    const { query: result } = await (await get(`https://commons.wikimedia.org/w/api.php?${query}`)).json()
    const asked = new Map((result.normalized ?? []).map(n => [n.to, n.from]))
    for (const page of Object.values(result.pages)) {
      const info = page.imageinfo?.[0]
      if (info) found.set((asked.get(page.title) ?? page.title).replace(/^File:/, ''), info)
    }
  }
  return found
}

async function fetchAll() {
  const picks = JSON.parse(readFileSync(PICKS, 'utf8'))
  const old = existsSync(RECORDS) ? JSON.parse(readFileSync(RECORDS, 'utf8')) : {}
  const missing = pictured.filter(c => !picks[c.name]).map(c => c.name)
  if (missing.length) throw new Error(`no pick for: ${missing.join(', ')}`)
  // Original files are throttled hard, so ask for a thumbnail narrower than the original.
  const found = await details(pictured.map(c => picks[c.name].file), WIDTHS[0])
  for (const width of WIDTHS.slice(1)) {
    const small = [...found].filter(([, info]) => info.width <= info.thumbwidth).map(([file]) => file)
    for (const [file, info] of await details(small, width)) found.set(file, info)
  }
  mkdirSync(resolve(IMAGES, 'source'), { recursive: true })
  const records = {}
  for (const c of pictured) {
    const { file } = picks[c.name]
    const info = found.get(file)
    if (!info) throw new Error(`${c.name}: Commons has no file "${file}"`)
    const meta = info.extmetadata ?? {}
    const licence = plain(meta.LicenseShortName?.value)
    if (!allowed(licence)) throw new Error(`${c.name}: licence "${licence}" is not on the allowed list`)
    records[c.name] = {
      file, licence, licenceUrl: meta.LicenseUrl?.value ?? '', page: info.descriptionurl,
      author: plain(meta.Artist?.value),
    }
    const target = resolve(IMAGES, 'source', `${slug(c.name)}.img`)
    if (existsSync(target) && old[c.name]?.file === file) continue
    writeFileSync(target, Buffer.from(await (await get(info.thumburl ?? info.url)).arrayBuffer()))
    // Saved after each download, so a stopped run carries on where it left off.
    old[c.name] = records[c.name]
    writeFileSync(RECORDS, `${JSON.stringify(old, null, 1)}\n`)
    console.log(`fetched ${c.name}`)
    await sleep(PAUSE)
  }
  writeFileSync(RECORDS, `${JSON.stringify(records, null, 1)}\n`)
  writeFileSync(CREDITS, credits(records))
  console.log(`${Object.keys(records).length} credits -> docs/creatures/images/credits.md`)
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  fetchAll().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
