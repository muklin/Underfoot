// A random Encounter, free of Foundry: which cards suit a place, who is in it, and what it says.

// The kind of Room (docs/world/rooms.md) each hotspot name stands for. A Village stands for its room.
const KINDS = {
  kitchen: ['Kitchen', 'Hushcoil'],
  'living-room': ['Living Room', 'Dining Room'],
  bedroom: ['Master Bedroom', 'Ground floor Bedroom', 'Study Bedroom', 'Mezzanine Bedroom'],
  bathroom: ['Bathroom', 'Ensuite'],
  'hall-and-stairs': ['Hall', 'Upstairs Hall', 'Top Floor Stairs', 'Stairs'],
  garage: ['Garage'],
  'utility-room': ['Laundry'],
  attic: ['Eaves Storage', 'Boxtown'],
  basement: ['Office', 'Lower Deck', 'Underdesk'],
  shed: ['Wood Pile', 'Firewood Pile', 'Splitlog'],
}

// The Villages: a random Encounter there keeps the map it was played on.
export const isVillage = place => ['Splitlog', 'Boxtown', 'Frondfall', 'Underdesk', 'Stillroot', 'Kitehold', 'Hushcoil'].includes(place)

// Anywhere else is the garden: the decks, paths, beds and outdoor stairs.
export const kindOf = place => Object.keys(KINDS).find(kind => KINDS[kind].includes(place)) ?? 'garden'

// Names the 2024 rules changed: the cards keep the old ones.
const NOW = { 'Cult Fanatic': 'Cultist Fanatic', Veteran: 'Warrior Veteran', Acolyte: 'Priest Acolyte', Thug: 'Tough' }

const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6 }

// Who takes part: each creature the card names, as many as its words say, else one.
// A name marked * has no stat block.
export function cast({ who = [], effect = '' } = {}) {
  return who.map(listed => {
    const name = listed.replace(/\*$/, '')
    const counted = effect.match(new RegExp(`\\b(${Object.keys(NUMBERS).join('|')})\\s+${name}`, 'i'))
    return { name: NOW[name] ?? name, count: counted ? NUMBERS[counted[1].toLowerCase()] : 1, missing: listed.endsWith('*') }
  })
}

// What is whispered to the GM: the three cards as pictures, who is in the Encounter, and what the modifier does if it fires.
export function pageFor({ threat, modifier, boon }, creatures, place, escape) {
  const card = c => `<img src="${escape(c.img)}" alt="${escape(c.name)}" style="width:32%;border:0">`
  const listed = creatures.map(c => `${c.count} × ${escape(c.name)}${c.missing ? ' (no stat block)' : ''}`).join(', ')
  const who = (modifier?.threat?.who ?? []).map(name => escape(name.replace(/\*$/, ''))).join(', ')
  return `<p><b>${escape(threat.name)}</b> <small>${escape(place)}</small></p>
<div style="display:flex;gap:2%">${card(threat)}${modifier ? card(modifier) : ''}${boon ? card(boon) : ''}</div>
<p>${escape(threat.threat?.effect ?? '')}</p>${listed ? `<p>Who: ${listed}</p>` : ''}
${modifier ? `<p><b>If it fires: ${escape(modifier.name)}</b>. Yours to use or not. ${escape(modifier.threat?.effect ?? '')}${who ? ` <i>(${who})</i>` : ''}</p>` : ''}
${boon ? `<p>Boon to win: ${escape(boon.name)}</p>` : ''}`
}

// One step harder or easier, by the number of creatures: up doubles, down halves (rounded, never below one).
export const scaled = (count, level) => level > 0 ? count * 2 : level < 0 ? Math.max(1, Math.round(count / 2)) : count
export const scaleCreatures = (list, level) => list.map(c => ({ ...c, count: scaled(c.count, level) }))
// Easier is offered only if it would change something: a lone creature cannot be halved.
export const canReduce = list => list.some(c => scaled(c.count, -1) < c.count)

// Challenge rating as the book writes it: 1/8, 1/4, 1/2, 1, 2...
export const crText = cr => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' })[cr] ?? String(cr)

// The Encounter's challenge, for the GM: each kind of creature with its rating, and the XP in all.
// `rated`: [{ name, count, cr, xp, missing }].
export function challengeOf(rated) {
  const parts = rated.map(r => `${r.count} × ${r.name} (${r.missing || r.cr == null ? 'no stat block' : `CR ${crText(r.cr)}`})`)
  const xp = rated.reduce((sum, r) => sum + r.count * (r.xp ?? 0), 0)
  return { text: parts.join(', '), xp }
}

// The XP the foes are worth in all, and what each of `n` characters gets.
export const shareOf = (total, n) => n ? Math.floor(total / n) : 0

// A card kept in the Schedule's entry: just what the dialog and the chat need.
export const slim = card => card ? { key: card.key, name: card.name, img: card.img } : null

// Which scene to copy for a random Encounter. A place with no maps of its own but a scene of its name (a Village)
// keeps that scene. Otherwise the choice is from the place's own maps and the standard wall map, by the turn.
export function chooseMap(maps, turn) {
  const pool = mapChoices(maps)
  return pool.length ? pool[turn % pool.length] : null
}

// The maps a place could use: the choice the GM is offered, and the pool the random pick is made from.
export function mapChoices({ rooms = [], place = null, wall = null, standard = null }) {
  if (!rooms.length && place) return [place]
  const pool = [...rooms, wall].filter(Boolean)
  return pool.length ? pool : [standard].filter(Boolean)
}
