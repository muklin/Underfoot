// Walls that meet at a point stay joined: drag a wall, or a selection of walls, and the walls that were not
// dragged but touch a moved end follow it. Foundry moves only the walls you drag, which leaves gaps.

const at = (c, j, x, y) => c[j] === x && c[j + 1] === y
const shares = (a = [], b = []) => !a.length || !b.length || a.some(id => b.includes(id))

// `moves` are the dragged walls: { id, old, now, levels } with [x1, y1, x2, y2]. `others` are every wall in the
// scene { id, c, levels }. Gives the updates for walls outside the drag that touch a moved end. A wall on no shared
// level stays. Walls inside the drag are left to the drag.
export function joinedUpdates({ moves, others }) {
  const dragged = new Set(moves.map(m => m.id))
  const ends = []
  for (const m of moves) {
    for (const i of [0, 2]) {
      if (m.old[i] !== m.now[i] || m.old[i + 1] !== m.now[i + 1]) {
        ends.push({ x: m.old[i], y: m.old[i + 1], to: [m.now[i], m.now[i + 1]], levels: m.levels })
      }
    }
  }
  const updates = []
  for (const wall of others) {
    if (dragged.has(wall.id)) continue
    const c = [...wall.c]
    let hit = false
    for (const j of [0, 2]) {
      const end = ends.find(e => at(c, j, e.x, e.y) && shares(e.levels, wall.levels))
      if (end) {
        c[j] = end.to[0]
        c[j + 1] = end.to[1]
        hit = true
      }
    }
    if (hit) updates.push({ _id: wall.id, c })
  }
  return updates
}
