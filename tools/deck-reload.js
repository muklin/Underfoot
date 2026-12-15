// Deck (the GM's request of 2026-12-15): three levels, floors, difficult terrain (the leaf pile, the grass), movement walls and two ladders.
// tools/deck-plan.py puts the plan in here. Each step runs once; the levels step asks first. Nothing the GM moves or deletes comes back.
try {
  const PLAN = __PLAN__
  const scene = game.scenes.find(s => s.name === 'Deck')
  if (scene) {
    const SIZE = PLAN.size
    const { sceneX = 0, sceneY = 0 } = scene.dimensions ?? {}
    const built = new Set(scene.getFlag('underfoot', 'deck') ?? [])
    const once = async (key, make) => {
      if (built.has(key)) return
      await make()
      built.add(key)
      await scene.setFlag('underfoot', 'deck', [...built])
    }
    const flat = ring => ring.flat().map((v, i) => v + (i % 2 ? sceneY : sceneX))
    const poly = ring => ({ type: 'polygon', points: flat(ring), hole: false })
    const elevation = (...ls) => ({ bottom: Math.min(...ls.map(l => l.elevation.bottom)), top: Math.max(...ls.map(l => l.elevation.top)), topInclusive: true })

    // 1. The levels. The one level the scene has becomes "1 Planking" 0 to 10; the grass and the rail are added without pictures.
    await once('levels', async () => {
      if (scene.levels.size !== 1) return
      const yes = await foundry.applications.api.DialogV2.confirm({
        window: { title: 'Deck: levels' },
        content: '<p>Make the Deck three levels: 1 Planking 0 to 10 ft (the picture), 2 Grass 10 to 30, 3 Fence rail 30 to 40 (no pictures)?</p>',
      })
      if (!yes) throw new Error('levels declined')
      const [first] = scene.levels
      const [lp, lg, lr] = PLAN.levels
      const ids = { plank: first.id, grass: foundry.utils.randomID(), rail: foundry.utils.randomID() }
      await scene.updateEmbeddedDocuments('Level', [{ _id: first.id, name: lp.name, sort: 0, elevation: { bottom: lp.bottom, top: lp.top } }])
      await scene.createEmbeddedDocuments('Level', [lg, lr].map((l, i) => ({
        _id: ids[l.key], name: l.name, sort: i + 1, elevation: { bottom: l.bottom, top: l.top }, background: { src: null }, foreground: { src: null },
        visibility: { levels: l.sees.map(k => ids[k]) },
      })), { keepId: true })
      ui.notifications.info('Deck: three levels made')
    })
    const ordered = [...scene.levels].sort((p, q) => p.elevation.bottom - q.elevation.bottom)
    if (ordered.length < 3) throw new Error('the Deck does not have its three levels yet')
    const [plank, grass, rail] = ordered

    // 2. Floors (Define Surface at the bottom of a level): a token with no floor of its own level under it falls to the highest one below.
    await once('floors', async () => {
      const surface = { type: 'defineSurface', name: 'Define Surface', system: { placement: 'bottom', light: false, move: true, sight: false, sound: false, occlusion: false, exposure: false, culling: false } }
      const floor = (name, color, ls, own, rings) => ({ name: `${name} (floor)`, color, levels: ls.map(l => l.id), elevation: elevation(own), shapes: rings.map(poly), behaviors: [surface], flags: { underfoot: { deck: 'floor' } } })
      await scene.createEmbeddedDocuments('Region', [
        floor('Planking', '#8a7a60', [plank, grass, rail], plank, [[[0, 0], [1920, 0], [1920, 1080], [0, 1080]]]),
        floor('Grass', '#4a8a30', [grass, rail], grass, PLAN.grass),
        floor('Fence rail', '#c8a050', [rail], rail, [PLAN.railNorth, PLAN.railWest]),
      ])
      ui.notifications.info('Deck: floors added')
    })

    // 3. Difficult terrain: walking costs double.
    await once('terrain', async () => {
      const slow = { type: 'modifyMovementCost', name: 'Difficult terrain', system: { difficulties: { walk: 2 } } }
      await scene.createEmbeddedDocuments('Region', [
        { name: 'Leaf pile (difficult terrain)', color: '#b8860b', levels: [plank.id], elevation: elevation(plank), shapes: [poly(PLAN.leaf)], behaviors: [slow], flags: { underfoot: { deck: 'terrain' } } },
        { name: 'Grass (difficult terrain)', color: '#4a8a30', levels: [grass.id], elevation: elevation(grass), shapes: PLAN.grass.map(poly), behaviors: [slow], flags: { underfoot: { deck: 'terrain' } } },
      ])
      ui.notifications.info('Deck: leaf pile and grass are difficult terrain')
    })

    // 4. Walls that stop movement only (sight runs over them), on the planking level: round the planking, and along the foot of the grass.
    await once('walls', async () => {
      const segs = (pts, closed) => Array.from({ length: closed ? pts.length : pts.length - 1 }, (_, i) => [...pts[i], ...pts[(i + 1) % pts.length]])
      const lines = [...segs(PLAN.boundary, false), ...PLAN.grass.flatMap(g => segs(g, true))]
      await scene.createEmbeddedDocuments('Wall', lines.map(([a, b, c, d]) => ({
        c: [a + sceneX, b + sceneY, c + sceneX, d + sceneY], dir: 0, door: 0, move: 20, sight: 0, light: 0, sound: 0, levels: [plank.id], flags: { underfoot: { deck: 'wall' } },
      })))
      ui.notifications.info(`Deck: ${lines.length} walls`)
    })

    // 5. Ladders: one Change Level square at the foot, joining the planking and the rail.
    for (const ld of PLAN.ladders) await once(`ladder:${ld.name}`, async () => {
      await scene.createEmbeddedDocuments('Region', [{
        name: `${ld.name} (foot)`, color: '#fe6c0b', levels: [plank.id, rail.id], elevation: elevation(plank, rail),
        shapes: [{ type: 'rectangle', x: ld.foot[0] + sceneX, y: ld.foot[1] + sceneY, width: SIZE, height: SIZE, rotation: 0, hole: false }],
        behaviors: [{ type: 'changeLevel', name: '', system: { movementActions: ['walk', 'fly', 'swim', 'burrow', 'crawl', 'climb', 'jump', 'blink'] } }],
        flags: { underfoot: { deck: 'ladder-foot' } },
      }])
      ui.notifications.info(`Deck: ladder foot added (${ld.name})`)
    })
  }
} catch (error) {
  console.error('reload scenes: Deck', error)
  ui.notifications.error('reload scenes: Deck failed: ' + error.message, { permanent: true })
}
