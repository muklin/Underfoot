// Joined walls: drag a wall, or a selection of walls, and the walls that touch a moved end follow it.
// A setting turns it off. The walls of one drag arrive one by one in the same tick, so they are gathered first.

import { joinedUpdates } from './walls-logic.mjs'

const ID = 'underfoot'
const pending = new Map()      // scene id -> { scene, moves }

Hooks.once('init', () => {
  game.settings.register(ID, 'joinedWalls', {
    name: 'Walls stay joined',
    hint: 'Dragging walls also moves the ends of the walls that touch them and were not dragged.',
    scope: 'client', config: true, type: Boolean, default: true,
  })
})

function flush(sceneId) {
  const { scene, moves } = pending.get(sceneId)
  pending.delete(sceneId)
  const others = scene.walls.map(w => ({ id: w.id, c: [...w.c], levels: [...w.levels] }))
  const updates = joinedUpdates({ moves, others })
  if (updates.length) scene.updateEmbeddedDocuments('Wall', updates, { underfootJoined: true })
}

Hooks.on('preUpdateWall', (wall, changes, options, userId) => {
  if (userId !== game.user.id || options.underfootJoined || !changes.c) return
  if (!game.settings.get(ID, 'joinedWalls')) return
  const scene = wall.parent
  if (!pending.has(scene.id)) {
    pending.set(scene.id, { scene, moves: [] })
    setTimeout(() => flush(scene.id), 0)
  }
  pending.get(scene.id).moves.push({ id: wall.id, old: [...wall.c], now: [...changes.c], levels: [...wall.levels] })
})
