// Mission rules, free of Foundry (docs/encounter-loop.md). The GM lists Missions at places. A Player
// joins one; enough joined makes it ready. A Mission has one Encounter in the Schedule at a time:
// the next one. Confirmed lines, with all the Players they need, come before pending ones. A line
// joins the bottom of its part: pending when raised, confirmed when its last Player joins. The GM
// may move them.

export const emptyBoard = () => ({ next: 1, missions: [], order: [], random: [] })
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

export const pending = line => line.short > 0

// One line for every Mission somebody has joined: its next Encounter still to play, or the
// Mission itself if none are listed. Later Encounters are not shown.
export function schedule(board, users) {
  const lines = board.missions.flatMap(mission => {
    const playing = joined(mission, users)
    if (!playing.length || finished(mission)) return []
    const next = mission.encounters.find(e => !e.played) ?? mission
    const short = Math.max(0, mission.players - playing.length)
    // When it reached its part: the first Player, or the one who made up the number.
    const since = playing[short ? 0 : mission.players - 1].commits[mission.id]
    return [{ id: next.id, title: next.title, mission, joined: playing, short, since }]
  })
  const slot = line => { const at = board.order.indexOf(slotKey(line)); return at < 0 ? board.order.length : at }
  lines.sort((a, b) => pending(a) - pending(b) || slot(a) - slot(b) || a.since - b.since)
  // Random Encounters happen now: on top, newest first.
  const now = (board.random ?? []).map(r => ({ ...r, random: true, mission: null, joined: [], short: 0 }))
  return [...now, ...lines]
}

export const addRandom = (board, entry) => ({ ...board, random: [entry, ...(board.random ?? [])] })

// What the GM's order remembers a line by. Confirmed again later, it is a new arrival.
const slotKey = line => pending(line) ? line.id : `${line.id}@${line.since}`

// The GM moves a line up (-1) or down (1), within its part.
export function move(board, users, id, by) {
  const lines = schedule(board, users)
  const order = lines.map(slotKey)
  const from = lines.findIndex(line => line.id === id), to = from + by
  if (from < 0 || to < 0 || to >= order.length || pending(lines[from]) !== pending(lines[to]) || lines[from].random || lines[to].random) return board
  ;[order[from], order[to]] = [order[to], order[from]]
  return { ...board, order }
}

// Marks a line played. The Mission's next Encounter joins at the end of the Schedule.
export function played(board, users, id) {
  if (board.random?.some(r => r.id === id)) return { ...board, random: board.random.filter(r => r.id !== id) }
  const before = schedule(board, users)
  const after = {
    ...board,
    missions: board.missions.map(m => ({
      ...m,
      done: m.done || m.id === id,
      encounters: m.encounters.map(e => e.id === id ? { ...e, played: true } : e),
    })),
  }
  const mission = before.find(line => line.id === id)?.mission
  const next = schedule(after, users).find(line => mission && line.mission?.id === mission.id)
  return { ...after, order: [...before.filter(line => line.id !== id && !line.random), ...(next ? [next] : [])].map(slotKey) }
}
