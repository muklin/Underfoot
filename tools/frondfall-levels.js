// Frondfall levels, floors and optional crossings (the GM's request of 2026-12-15). Each part runs once, and the parts that change
// what the GM already has ask first.
//   Heights: Tunnels -30 to 0, Ground 0 to 49, a new picture-less level "Ground top" 49 to 50, Behind the stumps 50 to 60, Overhead
//   leaves 120 to 130. Regions made earlier move to the heights of their levels.
//   Floors: the ground (0) under every level above it, so a token that steps off a platform falls to it; the platforms (50).
//   Crossings: every one asks first (a confirmation dialog) instead of moving the token at once.
//   Player text: what each crossing asks a Player ("Climb out of the tunnel?"), written once where a crossing has none.
//   Ground edge: a movement-only wall along the foot of the wall of the garden, so nobody walks into it.
try {
  const scene = game.scenes.find(s => s.name === 'Frondfall' && s.levels.some(l => l.background?.src === 'Scenes/frondfall/sub.webp'))
  if (scene) {
    const BEHIND = __BEHIND__
    const EDGE = __EDGE__
    const { sceneX = 0, sceneY = 0 } = scene.dimensions ?? {}
    const find = src => scene.levels.find(l => l.background?.src === `Scenes/frondfall/${src}.webp` || l.foreground?.src === `Scenes/frondfall/${src}.webp`)
    const lv = { sub: find('sub'), gnd: find('ground'), behind: find('behind'), top: find('overhead') }
    if (Object.values(lv).some(l => !l)) throw new Error('Frondfall levels not found by their pictures')
    const done = key => scene.getFlag('underfoot', key)
    const flat = ring => ring.flat().map((v, i) => v + (i % 2 ? sceneY : sceneX))
    const ask = (title, text) => foundry.applications.api.DialogV2.confirm({ window: { title }, content: `<p>${text}</p>` })

    // 1. Heights, names, the new level, and the regions made earlier.
    if (!done('frondfallHeights')) {
      const yes = await ask('Frondfall: heights', 'Set the heights: Tunnels -30 to 0, Ground 0 to 49, a new level "3 Ground top" 49 to 50 (no picture), Behind the stumps 50 to 60, Overhead leaves 120 to 130? The levels are renumbered 1 to 5, and the regions made earlier move to the heights of their levels.')
      if (yes) {
        const H = { sub: [-30, 0, 0, '1 Tunnels'], gnd: [0, 49, 1, '2 Ground'], behind: [50, 60, 3, '4 Behind the stumps'], top: [120, 130, 4, '5 Overhead leaves'] }
        await scene.updateEmbeddedDocuments('Level', Object.entries(H).map(([k, [bottom, top, sort, name]]) => ({ _id: lv[k].id, name, sort, elevation: { bottom, top } })))
        if (!scene.levels.some(l => l.elevation.bottom === 49 && l.elevation.top === 50)) {
          await scene.createEmbeddedDocuments('Level', [{
            name: '3 Ground top', sort: 2, elevation: { bottom: 49, top: 50 }, background: { src: null }, foreground: { src: null },
            visibility: { levels: [lv.gnd.id] },
          }])
        }
        const fixes = []
        for (const r of scene.regions) {
          if (!r.flags?.underfoot?.frondfall) continue
          const own = [...r.levels].map(id => scene.levels.get(id)).filter(Boolean)
          if (!own.length) continue
          const want = { bottom: Math.min(...own.map(l => l.elevation.bottom)), top: Math.max(...own.map(l => l.elevation.top)), topInclusive: true }
          if (r.elevation.bottom !== want.bottom || r.elevation.top !== want.top) fixes.push({ _id: r.id, elevation: want })
        }
        if (fixes.length) await scene.updateEmbeddedDocuments('Region', fixes)
        await scene.setFlag('underfoot', 'frondfallHeights', true)
        ui.notifications.info(`Frondfall: heights set, ${fixes.length} regions moved`)
      }
    }
    const ledge = scene.levels.find(l => l.elevation.bottom === 49 && l.elevation.top === 50)

    // 2. Floors: the ground under everything above it, and the platforms behind the stumps.
    if (done('frondfallHeights') && !done('frondfallFloors')) {
      const upper = [lv.gnd, ledge, lv.behind, lv.top].filter(Boolean).map(l => l.id)
      const surface = { type: 'defineSurface', name: 'Define Surface', system: { placement: 'bottom', light: false, move: true, sight: false, sound: false, occlusion: false, exposure: false, culling: false } }
      await scene.createEmbeddedDocuments('Region', [
        { name: 'Ground (floor)', color: '#8a7a60', levels: upper, elevation: { bottom: 0, top: 49, topInclusive: true },
          shapes: [{ type: 'polygon', points: flat([[0, 0], [1344, 0], [1344, 756], [0, 756]]), hole: false }], behaviors: [surface], flags: { underfoot: { frondfall: 'floor' } } },
        { name: 'Platforms behind the stumps (floor)', color: '#c8a050', levels: [lv.behind.id, lv.top.id], elevation: { bottom: 50, top: 60, topInclusive: true },
          shapes: BEHIND.map(ring => ({ type: 'polygon', points: flat(ring), hole: false })), behaviors: [surface], flags: { underfoot: { frondfall: 'floor' } } },
      ])
      await scene.setFlag('underfoot', 'frondfallFloors', true)
      ui.notifications.info('Frondfall: ground and platform floors added, so a token over no platform falls')
    }

    // 3. Crossings ask first.
    if (!done('frondfallOptional')) {
      const tele = scene.regions.filter(r => r.flags?.underfoot?.frondfall === 'crossing').flatMap(r => r.behaviors.filter(b => b.type === 'teleportToken' && !b.system.choice))
      if (tele.length) {
        const yes = await ask('Frondfall: crossings', `Make all ${tele.length} crossings optional? Stepping on one then asks first, instead of moving the token at once.`)
        if (yes) {
          for (const b of tele) await b.update({ 'system.choice': true })
          ui.notifications.info(`Frondfall: ${tele.length} crossings now ask first`)
        }
      }
      await scene.setFlag('underfoot', 'frondfallOptional', true)
    }

    // 3b. What Players read in a crossing's dialog (they are not told where it leads). The GM's text stays Foundry's own. Added once, and
    // only where a crossing has no text of its own.
    if (!done('frondfallDialogText')) {
      const textFor = r => {
        const base = r.name.replace(/ \(.*$/, '')
        const from = r.levels.first?.() ?? [...r.levels][0]
        if (base.startsWith('Tunnel:')) return from === lv.sub.id ? 'Climb out of the tunnel?' : 'Go down into the tunnel?'
        if (base.startsWith('Stair:')) return from === lv.behind.id ? 'Climb down the ladder to the ground?' : 'Climb the ladder to the platform behind the stump?'
        if (base === 'Door: round door') return from === lv.behind.id ? 'Go back out through the round door?' : 'Go through the round door?'
        if (base.startsWith('Door:')) return 'Go through the door?'
        return null
      }
      let n = 0
      for (const r of scene.regions) {
        if (r.flags?.underfoot?.frondfall !== 'crossing') continue
        const text = textFor(r)
        for (const b of r.behaviors) {
          if (b.type !== 'teleportToken' || b.system.dialog?.unrevealed || !text) continue
          await b.update({ 'system.dialog.unrevealed': text })
          n++
        }
      }
      await scene.setFlag('underfoot', 'frondfallDialogText', true)
      ui.notifications.info(`Frondfall: Player text set on ${n} crossings`)
    }

    // 4. The foot of the wall: movement only, on the ground level.
    if (!done('frondfallGroundEdge')) {
      const walls = EDGE.slice(1).map((p, i) => ({ c: [...EDGE[i], ...p].map((v, k) => v + (k % 2 ? sceneY : sceneX)), dir: 0, door: 0, move: 20, sight: 0, light: 0, sound: 0,
        levels: [lv.gnd.id], flags: { underfoot: { frondfall: 'ground-edge' } } }))
      await scene.createEmbeddedDocuments('Wall', walls)
      await scene.setFlag('underfoot', 'frondfallGroundEdge', true)
      ui.notifications.info(`Frondfall: ${walls.length} walls along the foot of the garden wall`)
    }

    // 5. Doors 3 and 7 (ground to behind), a floor patch at door 1's landing, the wicker platform with its ladder (item 4, a level
    // 10 to 11 with no picture) and the ledge at 49 ft with a door to a new level, "Hermit house" 60 to 70 (item 6). Asks first, once.
    // Existing levels keep their names' words, heights and "can see" settings; the levels are only renumbered by height.
    if (done('frondfallHeights') && ledge && !done('frondfallItems')) {
      const yes = await ask('Frondfall: new doors and levels', 'Add: doors 3 and 7 between Ground and Behind the stumps, a floor patch at door 1, a 10 ft wicker platform (a new level, no picture) with its ladder, and the 49 ft ledge floor with its door to a new level "Hermit house" (60 to 70)? Levels are renumbered by height.')
      if (yes) {
        const addLevel = async (name, bottom, topH, sees) => scene.levels.find(l => l.elevation.bottom === bottom && l.elevation.top === topH)
          ?? (await scene.createEmbeddedDocuments('Level', [{ name, sort: 0, elevation: { bottom, top: topH }, background: { src: null }, foreground: { src: null }, visibility: { levels: sees } }]))[0]
        const plat = await addLevel('Wicker platform', 10, 11, [lv.gnd.id])
        const hermit = await addLevel('Hermit house', 60, 70, [])
        const ordered = [...scene.levels].sort((p, q) => p.elevation.bottom - q.elevation.bottom || p.elevation.top - q.elevation.top)
        await scene.updateEmbeddedDocuments('Level', ordered.map((l, i) => ({ _id: l.id, sort: i, name: `${i + 1} ${l.name.replace(/^\d+\s+/, '')}` })))

        const rect = (x, y) => ({ type: 'rectangle', x: x + sceneX, y: y + sceneY, width: 28, height: 28, rotation: 0, hole: false })
        const elev = l => ({ bottom: l.elevation.bottom, top: l.elevation.top, topInclusive: true })
        const make = (name, color, level, shape, kind, behaviors = [], id) => ({ ...(id ? { _id: id } : {}), name, color, levels: [level.id], elevation: elev(level), shapes: [shape], behaviors, flags: { underfoot: { frondfall: kind, v: 3 } } })
        const go = (uuid, text) => ({ type: 'teleportToken', name: '', system: { destinations: [uuid], placement: 'center', snap: true, choice: true, revealed: false, dialog: { unrevealed: text } } })
        const uuid = id => `Scene.${scene.id}.Region.${id}`
        // A crossing square at (ax, ay) on level A and one at (bx, by) on level B, each with a landing square beside it (8 left, 8 down).
        const link = async (name, A, [ax, ay], B, [bx, by], textUp, textDown) => {
          const lA = foundry.utils.randomID(), lB = foundry.utils.randomID()
          await scene.createEmbeddedDocuments('Region', [
            make(`Landing: ${name} (${A.name})`, '#22aa55', A, rect(ax - 8, ay + 8), 'landing', [], lA),
            make(`Landing: ${name} (${B.name})`, '#22aa55', B, rect(bx - 8, by + 8), 'landing', [], lB),
          ], { keepId: true })
          await scene.createEmbeddedDocuments('Region', [
            make(`${name} (${A.name})`, '#fe6c0b', A, rect(ax, ay), 'crossing', [go(uuid(lB), textUp)]),
            make(`${name} (${B.name})`, '#fe6c0b', B, rect(bx, by), 'crossing', [go(uuid(lA), textDown)]),
          ])
        }
        const surface = { type: 'defineSurface', name: 'Define Surface', system: { placement: 'bottom', light: false, move: true, sight: false, sound: false, occlusion: false, exposure: false, culling: false } }
        const floorOf = (name, levels, bottom, topH, ring) => ({ name, color: '#c8a050', levels, elevation: { bottom, top: topH, topInclusive: true },
          shapes: [{ type: 'polygon', points: flat(ring), hole: false }], behaviors: [surface], flags: { underfoot: { frondfall: 'floor' } } })

        // The ground floor reaches the platform too, so a token that steps off it falls to the ground.
        const groundFloor = scene.regions.find(r => r.flags?.underfoot?.frondfall === 'floor' && r.name === 'Ground (floor)')
        if (groundFloor && !groundFloor.levels.has(plat.id)) await groundFloor.update({ levels: [...groundFloor.levels, plat.id] })

        await scene.createEmbeddedDocuments('Region', [
          floorOf('Door 1 pad behind the stumps (floor)', [lv.behind.id, lv.top.id], 50, 60, [[1205, 108], [1262, 104], [1282, 118], [1255, 138], [1205, 134]]),
          floorOf('Wicker platform (floor)', [plat.id, ledge.id], 10, 11, [[908, 200], [922, 188], [955, 184], [957, 222], [938, 222], [915, 212], [908, 206]]),
          floorOf('Ledge at 49 ft (floor)', [ledge.id, lv.behind.id, lv.top.id], 49, 50, [[762, 90], [800, 86], [803, 108], [806, 132], [814, 147], [812, 153], [794, 151], [772, 135], [765, 115], [761, 104]]),
        ])

        await link('Door: leaf house', lv.gnd, [1081, 103], lv.behind, [1081, 111], 'Go through the door?', 'Go back out through the door?')
        await link('Door: small round door', lv.gnd, [706, 28], lv.behind, [706, 48], 'Go through the door?', 'Go back out through the door?')
        await link('Stair: wicker ladder', lv.gnd, [931, 221], plat, [926, 192], 'Climb the ladder?', 'Climb down the ladder?')
        await link("Door: hermit's house", ledge, [776, 80], hermit, [776, 80], 'Go through the door?', 'Go back out through the door?')
        await scene.setFlag('underfoot', 'frondfallItems', true)
        ui.notifications.info('Frondfall: doors 3 and 7, the wicker platform with its ladder, the 49 ft ledge and the hermit house door added')
      }
    }

    // 6. The acorn house door led to a landing that is gone. Its Behind side is made (a crossing and a landing) and the ground crossing
    // points at it. Asks first, once.
    if (!done('frondfallAcorn')) {
      const cross = scene.regions.find(r => r.flags?.underfoot?.frondfall === 'crossing' && r.name.startsWith('Door: acorn house (') && r.levels.has(lv.gnd.id))
      const back = scene.regions.find(r => r.flags?.underfoot?.frondfall === 'landing' && r.name.startsWith('Landing: Door: acorn house (') && r.levels.has(lv.gnd.id))
      const tele = cross?.behaviors.find(b => b.type === 'teleportToken')
      if (tele && back && tele.system.destinations.some(d => !scene.regions.has(d.split('.').at(-1)))) {
        const yes = await ask('Frondfall: acorn house', 'The acorn house door on the ground leads nowhere. Make its side on Behind the stumps and join them?')
        if (yes) {
          const rect = (x, y) => ({ type: 'rectangle', x: x + sceneX, y: y + sceneY, width: 28, height: 28, rotation: 0, hole: false })
          const level = lv.behind
          const elev = { bottom: level.elevation.bottom, top: level.elevation.top, topInclusive: true }
          const landId = foundry.utils.randomID()
          const mk = (name, color, shape, kind, behaviors, id) => ({ ...(id ? { _id: id } : {}), name, color, levels: [level.id], elevation: elev, shapes: [shape], behaviors, flags: { underfoot: { frondfall: kind, v: 3 } } })
          await scene.createEmbeddedDocuments('Region', [mk(`Landing: Door: acorn house (${level.name})`, '#22aa55', rect(333, 117), 'landing', [], landId)], { keepId: true })
          await scene.createEmbeddedDocuments('Region', [mk(`Door: acorn house (${level.name})`, '#fe6c0b', rect(341, 109), 'crossing', [
            { type: 'teleportToken', name: '', system: { destinations: [back.uuid], placement: 'center', snap: true, choice: true, revealed: false, dialog: { unrevealed: 'Go back out through the door?' } } }])])
          await tele.update({ 'system.destinations': [`Scene.${scene.id}.Region.${landId}`], 'system.choice': true, ...(tele.system.dialog?.unrevealed ? {} : { 'system.dialog.unrevealed': 'Go through the door?' }) })
          await scene.setFlag('underfoot', 'frondfallAcorn', true)
          ui.notifications.info('Frondfall: acorn house door joined to Behind the stumps')
        }
      } else await scene.setFlag('underfoot', 'frondfallAcorn', true)
    }
  }
} catch (error) {
  console.error('reload scenes: Frondfall levels', error)
  ui.notifications.error('reload scenes: Frondfall levels failed: ' + error.message, { permanent: true })
}
