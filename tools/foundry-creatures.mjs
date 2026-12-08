// Loads the creatures, portraits and tokens into the open Foundry world.
//   node tools/foundry-creatures.mjs                 all creatures
//   node tools/foundry-creatures.mjs Mosquito ...    named creatures
//   node tools/foundry-creatures.mjs --dry           show the features, send nothing
// Needs Foundry running with a dnd5e world, a Gamemaster connected and the
// foundry-mcp backend listening. Needs the pictures from creature-tokens.py.
// A rerun keeps actors and features already there, adds what is missing and puts
// numbers, size and biography back to the creature data.
// Then run the macro it writes inside Foundry. It files every creature by side
// and rating, sizes tokens over 4 squares and finishes those from foundry-magic.mjs.
// A copy goes to Foundry's Data folder, so one saved macro (RUNNER) stays current.

import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { abilities, creatures, crText, hitPoints, lengthText, mod, sizeOf, sizeText, squares, trueSize } from './creatures.mjs'
import { IMAGES, RECORDS, slug } from './creature-images.mjs'
import { magic } from './magic-data.mjs'
import { flora } from './flora-data.mjs'
import { publicText } from './creature-public.mjs'

const PORT = Number(process.env.FOUNDRY_MCP_PORT) || 31414 // foundry-mcp control channel
const FOLDER = 'Underfoot Creatures'
const WEB_PATH = 'underfoot/creatures' // below Foundry's Data folder
const KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha']
const SIZES = { Tiny: 'tiny', Small: 'sm', Medium: 'med', Large: 'lg', Huge: 'huge', Gargantuan: 'grg' }
export const MACRO = fileURLToPath(new URL('foundry-finish.js', import.meta.url))
const DICE = { Tiny: 4, Small: 6, Medium: 8, Large: 10, Huge: 12 }
const SKILLS = { Perception: ['prc', 4], Stealth: ['ste', 1], Survival: ['sur', 4] } // key, ability index
const PROFICIENCY = 2

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const html = text => `<p>${escape(text).replace(/\*([^*]+)\*/g, '<em>$1</em>')}</p>`
const list = text => (text ? text.split(', ').map(s => s.toLowerCase()) : [])
export const imagePath = (kind, name) => `${WEB_PATH}/${kind}/${slug(name)}.webp`
// Foundry wants 16 letters or digits. Taken from the names, so a rerun writes the same one.
export const activityId = (...names) => createHash('sha256').update(names.join('|')).digest('hex').slice(0, 16)

export function movement(speed) {
  const out = { walk: 0, climb: 0, fly: 0, swim: 0, burrow: 0, units: 'ft' }
  for (const [, kind, feet] of speed.matchAll(/(?:(climb|fly|swim|burrow) )?(\d+) ft\./g)) out[kind ?? 'walk'] = Number(feet)
  return out
}

export function senses(text = '') {
  const out = { units: 'ft', special: '' }
  const notes = []
  for (const [, name, feet, note] of text.matchAll(/(Darkvision|Blindsight|Tremorsense|Truesight) (\d+) ft\.(?: \(([^)]*)\))?/g)) {
    out[name.toLowerCase()] = Number(feet)
    if (note) notes.push(`${name}: ${note}`)
  }
  out.special = notes.join('; ')
  return out
}

export function skills(c) {
  const scores = abilities(c)
  return Object.fromEntries(Object.entries(c.skills ?? {}).map(([name, total]) => {
    if (!SKILLS[name]) throw new Error(`${c.name}: unknown skill ${name}`)
    const [key, ability] = SKILLS[name]
    const extra = total - mod(scores[ability])
    const times = Math.max(0, Math.min(2, Math.floor(extra / PROFICIENCY)))
    // What proficiency does not cover goes in as a flat bonus.
    const rest = extra - times * PROFICIENCY
    // dnd5e reads a skill given without an ability as Dexterity.
    return [key, { ability: KEYS[ability], value: times, ...(rest ? { bonuses: { check: String(rest) } } : {}) }]
  }))
}

// The public biography: all a Player sees of a creature.
export function publicHtml(name) {
  if (!publicText[name]) throw new Error(`${name}: no public text`)
  return html(publicText[name])
}

export function photoCredit(credit) {
  const licence = credit.licenceUrl ? `<a href="${escape(credit.licenceUrl)}">${escape(credit.licence)}</a>` : escape(credit.licence)
  return `<p><small>Photo: <a href="${escape(credit.page)}">${escape(credit.file)}</a> by ${escape(credit.author || 'not stated')}, ${licence}. Cropped and resized.</small></p>`
}

export function biography(c, credit) {
  const head = c.hazard
    ? `Hazard, not a creature · patch ${squares(c)} square${squares(c) > 1 ? 's' : ''} across`
    : `${sizeText(c)} · real body ${lengthText(c)} · rating ${crText(c.cr)}${c.from ? ` · from ${c.from[0]}` : ''}`
  const out = [
    `<p><em>${head}</em></p>`,
    ...(c.look ? [`<p><strong>Look</strong> ${escape(c.look)}</p>`] : []),
    `<p><strong>Rooms</strong> ${escape(c.rooms)}</p>`,
    `<p><strong>Way out</strong> ${escape(c.way)}</p>`,
  ]
  if (c.changed) out.push(`<p><strong>Changed from source</strong> ${escape(c.changed)}</p>`)
  if (c.synergy) out.push(`<p><strong>Synergy with ${escape(c.synergy[0])}.</strong> ${escape(c.synergy[1])}</p>`)
  if (credit) out.push(photoCredit(credit))
  if (c.hazard) {
    // Its traits and actions are on the sheet; the numbers want checking.
    out.push('<p><small>Numbers follow the Dungeon Master\'s Guide hazard, from memory.</small></p>')
    return out.join('\n')
  }
  // New blocks borrow traits and actions from translated ones, so all carry the credit.
  out.push('<p><small>Includes material from the System Reference Document 5.2 by Wizards of the Coast LLC, <a href="https://creativecommons.org/licenses/by/4.0/legalcode">CC BY 4.0</a>.</small></p>')
  return out.join('\n')
}

export function actorData(c, credit) {
  const scores = abilities(c)
  const bonus = c.hd * mod(scores[2])
  const hp = hitPoints(c)
  return {
    name: c.name,
    type: 'npc',
    img: imagePath('token', c.name), // Foundry copies this to the prototype token
    system: {
      abilities: Object.fromEntries(KEYS.map((key, i) => [key, { value: scores[i] }])),
      attributes: {
        ac: { calc: 'flat', flat: c.ac },
        hp: { value: hp, max: hp, formula: `${c.hd}d${DICE[c.build]}${bonus ? ` ${bonus < 0 ? '-' : '+'} ${Math.abs(bonus)}` : ''}` },
        movement: movement(c.speed),
        senses: senses(c.senses),
      },
      details: {
        cr: c.cr,
        type: { value: c.creatureType ?? 'beast', swarm: c.swarm ? SIZES[trueSize(c.mm)] : '' },
        biography: { value: biography(c, credit), public: publicHtml(c.name) },
      },
      traits: { size: SIZES[sizeOf(c)], di: { value: list(c.imm) }, dr: { value: list(c.res) }, ci: { value: list(c.cond) } },
      skills: skills(c),
      source: { custom: 'Underfoot', rules: '2024' },
    },
  }
}

const dice = ([, number, die, sign, flat, type]) => ({
  number: Number(number), denomination: Number(die), type: type.toLowerCase(),
  bonus: flat ? Number(flat) * (sign === '+' ? 1 : -1) : 0,
})

export function attack(c, text) {
  const head = text.match(/^\*Melee Attack Roll:\* \+(\d+)(?: \([^)]*\))?, reach (\d+) ft\. (.*)$/)
  if (!head) return null
  const [, toHit, reach] = head
  let rest = head[3]
  const parts = []
  for (let found; (found = rest.match(/^(?: plus )?\d+ \((\d+)d(\d+)(?: ([+−-]) (\d+))?\) (\w+) damage/));) {
    parts.push(dice(found))
    rest = rest.slice(found[0].length)
  }
  if (!parts.length) throw new Error(`${c.name}: no damage in "${text}"`)
  const scores = abilities(c)
  const fits = ['str', 'dex'].map(key => [key, mod(scores[KEYS.indexOf(key)])]).filter(([, m]) => m + PROFICIENCY === Number(toHit))
  if (!fits.length) throw new Error(`${c.name}: no ability gives +${toHit}`)
  const [ability, abilityMod] = fits.find(([, m]) => m === parts[0].bonus) ?? fits[0]
  return { ability, abilityMod, reach: Number(reach), parts }
}

export function save(text) {
  const head = text.match(/\*(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw:\* (\d+),/)
  if (!head) return null
  const failure = text.split('*Failure:*')[1] ?? ''
  const hit = failure.match(/^ \d+ \((\d+)d(\d+)(?: ([+−-]) (\d+))?\) (\w+) damage/)
  const line = text.match(/(\d+)-foot-long, (\d+)-foot-wide Line/)
  const around = text.match(/each creature within (\d+) feet/)
  return {
    ability: head[1].slice(0, 3).toLowerCase(),
    dc: Number(head[2]),
    parts: hit ? [dice(hit)] : [],
    half: text.includes('*Success:* half'),
    area: line ? { type: 'line', size: line[1], width: line[2] } : around ? { type: 'radius', size: around[1] } : null,
    range: Number(text.match(/within (\d+) feet/)?.[1]) || null,
  }
}

// Paste this into a Foundry script macro once. It runs the latest copy.
export const RUNNER = `const script = await (await fetch('underfoot/finish.js', { cache: 'no-store' })).text()
await new (Object.getPrototypeOf(async () => {}).constructor)(script)()`

// Writes the macro beside this file and where RUNNER reads it.
export function writeMacro(pictures) {
  writeFileSync(MACRO, tokenMacro())
  writeFileSync(resolve(pictures, '..', 'finish.js'), tokenMacro())
}

// A Foundry macro for what the bridge cannot set: the folder tree (side, then
// rating), tokens past the 4 squares of a Gargantuan creature, and the token of
// each magical creature. Safe to run again after any load.
export function tokenMacro() {
  const side = Object.fromEntries([...creatures.map(c => [c.name, 'Natural']), ...[...magic, ...flora].map(c => [c.name, 'Unnatural'])])
  const wide = Object.fromEntries([...creatures, ...flora].filter(c => squares(c) > 4).map(c => [c.name, squares(c)]))
  const art = Object.fromEntries(magic.map(c => [c.name, c.art ?? imagePath('token', c.name)]))
  const hazards = flora.filter(c => c.hazard).map(c => c.name)
  return `// Written by tools/foundry-creatures.mjs. Paste into a script macro and run as Gamemaster.
const SIDE = ${JSON.stringify(side, null, 2)}
const SQUARES = ${JSON.stringify(wide, null, 2)}
const ART = ${JSON.stringify(art, null, 2)}
const HAZARDS = ${JSON.stringify(hazards)}
const FRACTIONS = { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }

// The folder of that name under that parent, made if absent.
async function folder(name, parent, extra = {}) {
  const up = parent?.id ?? null
  return game.folders.find(f => f.type === 'Actor' && f.name === name && (f.folder?.id ?? null) === up)
    ?? await Folder.create({ name, type: 'Actor', folder: up, ...extra })
}

const root = await folder('${FOLDER}')
let filed = 0
for (const actor of [...game.actors]) {
  const kind = SIDE[actor.name]
  if (!kind || actor.type !== 'npc') continue
  // Ratings sort by number, so their folders are ordered by hand.
  const group = await folder(kind, root, { sorting: 'm' })
  const rating = actor.system.details.cr
  // Hazards have no rating, so they sit first in a folder of their own.
  const home = HAZARDS.includes(actor.name)
    ? await folder('Hazards', group, { sort: 0 })
    : await folder(\`CR \${FRACTIONS[rating] ?? rating}\`, group, { sort: Math.round((rating + 1) * 1000) })
  const change = { folder: home.id }
  const picture = ART[actor.name]
  if (picture) {
    Object.assign(change, {
      'prototypeToken.name': actor.name,
      'prototypeToken.texture.src': picture,
      'prototypeToken.randomImg': false,
    })
    // A photo token carries its own rim.
    if (picture.startsWith('underfoot/')) change['prototypeToken.ring.enabled'] = false
  }
  const across = SQUARES[actor.name]
  if (across) Object.assign(change, { 'prototypeToken.width': across, 'prototypeToken.height': across })
  await actor.update(change)
  filed++
}

// Folders left empty by earlier loads.
for (const old of game.folders.filter(f => f.type === 'Actor' && ['Foundry MCP Creatures', 'Unnatural Creatures'].includes(f.name))) {
  if (!old.contents.length && !game.folders.some(f => f.folder?.id === old.id)) await old.delete()
}
ui.notifications.info(\`Underfoot: \${filed} of \${Object.keys(SIDE).length} creatures filed.\`)
`
}

// Every trait, action, bonus action and reaction of a creature.
export function features(c) {
  const groups = [[c.traits, 'special'], [c.actions, 'action'], [c.bonus, 'bonus'], [c.reactions, 'reaction']]
  return groups.flatMap(([entries, activation]) => (entries ?? []).map(([title, text]) => {
    const [, name, recharge, daily] = title.match(/^(.*?)(?: \((?:Recharge (\d)(?:–6)?|(\d+)\/Day)\))?$/)
    const feature = { name, activation, text, description: html(text) }
    if (recharge) feature.uses = { max: '1', spent: 0, recovery: [{ period: 'recharge', type: 'recoverAll', formula: recharge }] }
    if (daily) feature.uses = { max: daily, spent: 0, recovery: [{ period: 'day', type: 'recoverAll' }] }
    const hit = attack(c, text)
    if (hit) return { ...feature, kind: 'attack', attack: hit }
    const throws = save(text)
    if (throws) return { ...feature, kind: 'save', save: throws }
    return { ...feature, kind: activation === 'special' ? 'passive' : 'utility' }
  }))
}

// The dnd5e activity for a saving throw or a plain action.
export function activity(c, feature) {
  const out = {
    _id: activityId(c.name, feature.name),
    type: feature.kind,
    activation: { type: feature.activation, value: 1, override: true },
  }
  if (feature.uses) out.consumption = { targets: [{ type: 'itemUses', value: '1', target: '' }] }
  if (feature.kind !== 'save') return out
  const { ability, dc, parts, half, area, range } = feature.save
  out.save = { ability: [ability], dc: { calculation: '', formula: String(dc) } }
  out.damage = {
    onSave: half ? 'half' : 'none',
    parts: parts.map(p => ({ number: p.number, denomination: p.denomination, bonus: p.bonus ? String(p.bonus) : '', types: [p.type] })),
  }
  out.target = area
    ? { override: true, template: { type: area.type, size: area.size, width: area.width ?? '', units: 'ft' }, affects: { type: 'creature' } }
    : { override: true, affects: { type: 'creature', count: '1' } }
  if (range && !area) out.range = { override: true, value: String(range), units: 'ft' }
  return out
}

export function client() {
  return new Promise((ready, failed) => {
    const socket = connect(PORT, '127.0.0.1')
    const waiting = new Map()
    let buffer = ''
    let next = 0
    socket.setEncoding('utf8')
    socket.once('error', error => failed(new Error(`no foundry-mcp backend on port ${PORT}: ${error.message}`)))
    socket.on('data', chunk => {
      buffer += chunk
      for (let end; (end = buffer.indexOf('\n')) >= 0; buffer = buffer.slice(end + 1)) {
        const reply = JSON.parse(buffer.slice(0, end))
        waiting.get(reply.id)?.(reply)
      }
    })
    const call = (name, args = {}) => new Promise((done, refused) => {
      const id = String(++next)
      const timer = setTimeout(() => refused(new Error(`${name}: no reply`)), 120000)
      waiting.set(id, reply => {
        clearTimeout(timer)
        waiting.delete(id)
        const text = reply.result?.content?.[0]?.text
        if (reply.error || reply.result?.isError) return refused(new Error(`${name}: ${reply.error?.message ?? text}`))
        try { done(JSON.parse(text)) } catch { done(text) }
      })
      socket.write(`${JSON.stringify({ id, method: 'call_tool', params: { name, args } })}\n`)
    })
    socket.once('connect', () => ready({ call, close: () => socket.end() }))
  })
}

export function copyPictures(chosen) {
  const options = resolve(process.env.LOCALAPPDATA ?? '', 'FoundryVTT/Config/options.json')
  const data = resolve(process.env.FOUNDRY_DATA ?? JSON.parse(readFileSync(options, 'utf8')).dataPath, 'Data')
  for (const kind of ['portrait', 'token']) {
    mkdirSync(resolve(data, WEB_PATH, kind), { recursive: true })
    for (const c of chosen) copyFileSync(resolve(IMAGES, kind, `${slug(c.name)}.webp`), resolve(data, imagePath(kind, c.name)))
  }
  return resolve(data, WEB_PATH)
}

async function addFeature(call, c, actorId, feature) {
  const common = { actorIdentifier: actorId, featureName: feature.name, description: feature.description, sourceRules: '2024' }
  if (feature.kind !== 'attack') return call('dnd5e-add-feature', { ...common, featureType: 'passive' })
  const { ability, reach, parts } = feature.attack
  return call('dnd5e-add-feature', {
    ...common,
    featureType: 'attack',
    attackType: 'melee',
    abilityModifier: ability,
    reachFt: reach,
    // The first part takes the ability modifier by itself.
    damageParts: parts.map(({ number, denomination, type, bonus }, i) => ({ number, denomination, type, ...(i && bonus ? { bonus } : {}) })),
  })
}

// Sets what the add tool cannot: activities, uses, and damage that differs from the modifier.
function patch(c, feature) {
  if (feature.kind === 'attack') {
    const { abilityMod, parts: [first] } = feature.attack
    if (first.bonus === abilityMod) return null
    return {
      damage: {
        base: {
          number: first.number, denomination: first.denomination, types: [first.type],
          bonus: String(first.bonus - abilityMod),
        },
      },
    }
  }
  if (feature.kind === 'passive') return feature.uses ? { uses: feature.uses } : null
  const made = activity(c, feature)
  return { activities: { [made._id]: made }, ...(feature.uses ? { uses: feature.uses } : {}) }
}

export async function load(chosen) {
  const credits = JSON.parse(readFileSync(RECORDS, 'utf8'))
  const { call, close } = await client()
  try {
    const world = await call('get-world-info')
    const system = world.system?.id ?? world.system
    if (system !== 'dnd5e') throw new Error(`world "${world.title}" runs ${system}, not dnd5e`)
    console.log(`world: ${world.title}`)
    const pictures = copyPictures(chosen)
    console.log(`pictures -> ${pictures}`)

    const npcs = async () => new Map((await call('list-characters', { type: 'npc' })).characters.map(a => [a.name, a.id]))
    let ids = await npcs()
    const missing = chosen.filter(c => !ids.has(c.name))
    if (missing.length) {
      await call('manage-actors', { action: 'create', folder: FOLDER, actors: missing.map(c => actorData(c, credits[c.name])) })
      ids = await npcs()
    }
    console.log(`actors: ${missing.length} created, ${chosen.length - missing.length} already there`)
    // A change of size here also resets the token, up to 4 squares.
    await call('manage-actors', {
      action: 'update',
      updates: chosen.map(c => ({ id: ids.get(c.name), img: imagePath('portrait', c.name), system: actorData(c, credits[c.name]).system })),
    })

    for (const c of chosen) {
      const id = ids.get(c.name)
      const wanted = features(c)
      const items = async () => new Map((await call('get-character', { identifier: id })).items.map(i => [i.name, i.id]))
      const had = await items()
      for (const feature of wanted) if (!had.has(feature.name)) await addFeature(call, c, id, feature)
      const have = await items()
      const itemUpdates = wanted.flatMap(feature => {
        const change = patch(c, feature)
        return change ? [{ id: have.get(feature.name), system: change }] : []
      })
      if (itemUpdates.length) await call('manage-actors', { action: 'update-items', actorIdentifier: id, itemUpdates })
      const lost = wanted.filter(f => !have.has(f.name)).map(f => f.name)
      if (lost.length) throw new Error(`${c.name}: missing ${lost.join(', ')}`)
      console.log(`${c.name}: ${wanted.length} features`)
    }
    writeMacro(pictures)
    console.log(`token macro -> ${MACRO}`)
  } finally {
    close()
  }
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  const args = process.argv.slice(2)
  const names = args.filter(a => a !== '--dry')
  const unknown = names.filter(n => !creatures.some(c => c.name === n))
  const chosen = names.length ? creatures.filter(c => names.includes(c.name)) : creatures
  if (unknown.length) {
    console.error(`no creature called: ${unknown.join(', ')}`)
    process.exitCode = 1
  } else if (args.includes('--dry')) {
    for (const c of chosen) {
      actorData(c)
      console.log(c.name)
      for (const f of features(c)) console.log(`  ${f.kind.padEnd(7)} ${f.activation.padEnd(8)} ${f.name} ${f.attack ? JSON.stringify(f.attack) : f.save ? JSON.stringify(f.save) : ''}`)
    }
  } else {
    load(chosen).catch(error => {
      console.error(error.message)
      process.exitCode = 1
    })
  }
}
