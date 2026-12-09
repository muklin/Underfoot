// Mission rules, free of Foundry (docs/encounter-loop.md). The GM lists Missions at places. A Player
// joins one; enough joined makes it ready. Its Encounters queue in the order Missions were raised,
// unless the GM moves them.

export const emptyBoard = () => ({ next: 1, missions: [], order: [] })
export const boardOf = stored => ({ ...emptyBoard(), ...stored })

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

// Adds a Mission, or changes the one with that id. `encounters` is one title per line; an
// Encounter whose title stays keeps its place in the queue and whether it is played.
export function saveMission(board, { id, title, text = '', place = '', players = 1, shown = true, encounters = '' }) {
  const old = board.missions.find(m => m.id === id)
  if (id && !old) throw new Error('that Mission is gone')
  const name = String(title ?? '').trim()
  if (!name) throw new Error('a Mission needs a title')
  let next = board.next
  const left = [...(old?.encounters ?? [])]
  const list = String(encounters).split('\n').map(line => line.trim()).filter(Boolean).map(line => {
    const at = left.findIndex(e => e.title === line)
    return at < 0 ? { id: `e${next++}`, title: line, played: false } : left.splice(at, 1)[0]
  })
  const mission = {
    id: id || `m${next++}`, title: name, text: String(text).trim(), place: String(place).trim(),
    players: Math.max(1, Math.floor(Number(players)) || 1), shown: Boolean(shown), done: Boolean(old?.done), encounters: list,
  }
  const missions = old ? board.missions.map(m => m.id === id ? mission : m) : [...board.missions, mission]
  return { ...board, next, missions }
}

export const removeMission = (board, id) => ({ ...board, missions: board.missions.filter(m => m.id !== id) })

export const finished = mission => mission.encounters.length ? mission.encounters.every(e => e.played) : mission.done

// The Missions at a place, as this User sees them.
export const here = (board, place, isGM) => board.missions.filter(m =>
  same(m.place, place) && (isGM || (m.shown && !finished(m))))

// The Players marked against `key` in a flag, first first. `users`: {id, name, isGM, commits, foes}.
const marked = (users, flag, key) => users.filter(u => !u.isGM && u[flag]?.[key])
  .sort((a, b) => a[flag][key] - b[flag][key])

export const joined = (mission, users) => marked(users, 'commits', mission.id)

// Players who offer to run the foes of an Encounter: not those playing it.
export const foePlayers = (line, users) => marked(users, 'foes', line.id).filter(u => !line.joined.some(j => j.id === u.id))

// One line per Encounter still to play, of every Mission somebody has joined. A Mission with no
// Encounters listed is one line.
export function schedule(board, users) {
  const lines = board.missions.flatMap(mission => {
    const playing = joined(mission, users)
    if (!playing.length || finished(mission)) return []
    const encounters = mission.encounters.length ? mission.encounters : [{ id: mission.id, title: mission.title }]
    return encounters.map((encounter, index) => ({
      id: encounter.id, title: encounter.title, mission, index, joined: playing,
      raised: playing[0].commits[mission.id], short: Math.max(0, mission.players - playing.length),
    })).filter((_, index) => !encounters[index].played)
  })
  const slot = line => { const at = board.order.indexOf(line.id); return at < 0 ? board.order.length : at }
  return lines.sort((a, b) => slot(a) - slot(b) || a.raised - b.raised || a.index - b.index)
}

// The GM moves a line up (-1) or down (1).
export function move(board, users, id, by) {
  const order = schedule(board, users).map(line => line.id)
  const from = order.indexOf(id), to = from + by
  if (from < 0 || to < 0 || to >= order.length) return board
  ;[order[from], order[to]] = [order[to], order[from]]
  return { ...board, order }
}

export const played = (board, id) => ({
  ...board,
  missions: board.missions.map(m => ({
    ...m,
    done: m.done || m.id === id,
    encounters: m.encounters.map(e => e.id === id ? { ...e, played: true } : e),
  })),
})
