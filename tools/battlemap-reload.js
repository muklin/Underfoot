// UnderFridge, SpiderwebCorner, Wallspace1, Wallspace2: scenes in the folder Battlemaps (tools/battlemap-plans.py puts the plans in here).
// Each scene is made once. Walls, lint and insulation (difficult terrain: walking costs double), surfaces, ladders and crossings are each added once and then
// left alone, so anything the GM moves or deletes in Foundry stays that way. Pictures are in Data/Scenes/<map>/.
try {
  const PLANS = __PLANS__
  const GRID = 28
  const folder = game.folders.find(f => f.type === 'Scene' && f.name === 'Battlemaps' && !f.folder)
    ?? await Folder.implementation.create({ name: 'Battlemaps', type: 'Scene' })
  for (const plan of PLANS) try {
    ui.notifications.info(`reload scenes: ${plan.name}`)
    let scene = game.scenes.find(s => s.flags?.underfoot?.battlemap === plan.name)
    if (!scene) {
      const ids = Object.fromEntries(plan.levels.map(l => [l.key, foundry.utils.randomID()]))
      scene = await Scene.implementation.create({
        name: plan.name, folder: folder.id, backgroundColor: '#000000', width: 1344, height: 756, padding: 0.25, active: false, navigation: true,
        grid: { type: 0, size: GRID, style: 'solidLines', thickness: 1, color: '#000000', alpha: 0.2, distance: 5, units: 'ft' },
        tokenVision: true, fog: { mode: 0 }, environment: { globalLight: { enabled: true, alpha: 0.5, bright: false, coloration: 1, luminosity: 0 } },
        levels: plan.levels.map((l, i) => ({
          _id: ids[l.key], name: l.name, sort: i, elevation: { bottom: l.bottom, top: l.top },
          background: { src: l.src }, foreground: { src: null }, visibility: { levels: l.sees.map(k => ids[k]) },
        })),
        initialLevel: ids[plan.start], flags: { underfoot: { battlemap: plan.name } },
      }, { blReviewed: true })
      ui.notifications.info(`Made the scene ${plan.name} in Battlemaps`)
    }
    // Levels are matched by order, lowest first, so the GM can change their heights freely; the reload never changes a height.
    const ordered = [...scene.levels].sort((p, q) => p.elevation.bottom - q.elevation.bottom)
    const levels = Object.fromEntries(plan.levels.map((l, i) => [l.key, ordered[i]]))
    if (Object.values(levels).some(l => !l)) throw new Error(`${plan.name} is missing a level; delete the scene and run again`)
    const { sceneX = 0, sceneY = 0 } = scene.dimensions ?? {}
    const built = new Set(scene.getFlag('underfoot', 'built') ?? [])
    const once = async (key, make) => {
      if (built.has(key)) return
      await make()
      built.add(key)
      await scene.setFlag('underfoot', 'built', [...built])
    }
    // The GM changed some level heights in Foundry: regions made earlier are moved to the heights of their level (after asking, once).
    await once('elevations', async () => {
      const home = r => {
        const sf = plan.surfaces.find(x => `${x.name} (floor)` === r.name)
        if (sf) return [levels[sf.level]]
        const own = [...r.levels].map(id => scene.levels.get(id)).filter(Boolean).sort((p, q) => p.elevation.bottom - q.elevation.bottom)
        return own.length > 1 ? [own[0], own.at(-1)] : own
      }
      const fixes = []
      for (const r of scene.regions) {
        if (!r.flags?.underfoot?.battlemap) continue
        const ls = home(r)
        if (!ls.length) continue
        const want = { bottom: ls[0].elevation.bottom, top: ls.at(-1).elevation.top, topInclusive: true }
        if (r.elevation.bottom !== want.bottom || r.elevation.top !== want.top) fixes.push({ _id: r.id, elevation: want })
      }
      if (!fixes.length) return
      const yes = await foundry.applications.api.DialogV2.confirm({
        window: { title: `${plan.name}: heights` },
        content: `<p>The level heights changed. Move ${fixes.length} regions made earlier (floors, lint, crossings) to the heights of their levels?</p>`,
      })
      if (yes) {
        await scene.updateEmbeddedDocuments('Region', fixes)
        ui.notifications.info(`${plan.name}: ${fixes.length} regions moved to their level heights`)
      }
    })

    // Level names are short ("2 Platforms"): the Better Levels list cuts off a long title. Levels named "Level 02 Name (10 | 20)" lose the
    // "Level 0" and the heights, whoever named them; a name already short is left alone.
    await once('levelNames', async () => {
      const fixes = [...scene.levels].map(l => [l, /^Level 0?(\d+)\s+(.*?)(?:\s*\([^)]*\))?$/.exec(l.name)]).filter(([, m]) => m)
        .map(([l, m]) => ({ _id: l.id, name: `${m[1]} ${m[2]}` }))
      if (fixes.length) await scene.updateEmbeddedDocuments('Level', fixes)
    })
    const elevation = level => ({ bottom: level.elevation.bottom, top: level.elevation.top, topInclusive: true })

    // Walls, one group per level and kind.
    const groups = {}
    for (const w of plan.walls) (groups[`walls:${w.level}:${w.tag}`] ??= []).push(w)
    for (const [key, ws] of Object.entries(groups)) await once(key, async () => {
      // A group that replaces an older, messier one (after asking): the older walls go first.
      const gone = ws[0].replaces ? scene.walls.filter(w => w.flags?.underfoot?.battlemap === ws[0].replaces) : []
      if (gone.length) {
        const yes = await foundry.applications.api.DialogV2.confirm({
          window: { title: `${plan.name}: walls` },
          content: `<p>Replace the ${gone.length} wall segments made earlier (${ws[0].replaces}) with ${ws.reduce((n, w) => n + w.pts.length, 0)} simpler ones?</p>`,
        })
        if (!yes) { built.add(key); await scene.setFlag('underfoot', 'built', [...built]); return }
        await scene.deleteEmbeddedDocuments('Wall', gone.map(w => w.id))
      }
      const data = ws.flatMap(w => {
        const n = w.closed ? w.pts.length : w.pts.length - 1
        return Array.from({ length: n }, (_, i) => {
          const a = w.pts[i], b = w.pts[(i + 1) % w.pts.length]
          return { c: [a[0] + sceneX, a[1] + sceneY, b[0] + sceneX, b[1] + sceneY], dir: 0, door: 0, move: w.move, sight: w.sight, light: w.light ?? 0, sound: w.sound ?? 0,
            levels: [levels[w.level].id, ...(w.also ?? []).map(k => levels[k].id)], flags: { underfoot: { battlemap: key } } }
        })
      })
      await scene.createEmbeddedDocuments('Wall', data)
      ui.notifications.info(`${plan.name}: ${data.length} walls (${key})`)
    })

    // Walls that stand through more than one level (the plasterboard through the walkway): walls made earlier get the extra levels, once.
    for (const [key, ws] of Object.entries(groups)) {
      if (!ws[0].also?.length) continue
      await once(`wallAlso:${key}`, async () => {
        const want = [levels[ws[0].level].id, ...ws[0].also.map(k => levels[k].id)]
        const fixes = scene.walls.filter(w => w.flags?.underfoot?.battlemap === key && want.some(id => !w.levels.has(id))).map(w => ({ _id: w.id, levels: [...new Set([...w.levels, ...want])] }))
        if (fixes.length) await scene.updateEmbeddedDocuments('Wall', fixes)
        ui.notifications.info(`${plan.name}: ${fixes.length} walls (${key}) now also act on the other levels`)
      })
    }

    // Walls the GM drew with no level (so they act on every level): the ones inside a box go to one level, once.
    for (const fix of plan.levelWalls) await once(`levelWalls:${fix.key}`, async () => {
      const [x0, y0, x1, y1] = fix.box
      const inside = ([x, y]) => x >= x0 + sceneX && x <= x1 + sceneX && y >= y0 + sceneY && y <= y1 + sceneY
      const found = scene.walls.filter(w => !w.levels.size && !w.flags?.underfoot?.battlemap && inside(w.c.slice(0, 2)) && inside(w.c.slice(2)))
      if (found.length) await scene.updateEmbeddedDocuments('Wall', found.map(w => ({ _id: w.id, levels: [levels[fix.level].id] })))
      ui.notifications.info(`${plan.name}: ${found.length} walls moved to ${levels[fix.level].name}`)
    })

    // Lint balls, insulation, cobweb and rope-only bridge stretches: difficult terrain. Each kind is added once.
    for (const kind of ['lint', 'web', 'rope', 'tray', 'cords', 'wires', 'cardboard', 'edge', 'carpet']) {
      const rs = plan.lint.filter(r => r.kind === kind)
      if (!rs.length) continue
      await once(kind, async () => {
        const flat = ring => ring.flat().map((v, i) => v + (i % 2 ? sceneY : sceneX))
        await scene.createEmbeddedDocuments('Region', rs.map(r => ({
          name: `${r.name} (difficult terrain)`, color: r.name.startsWith('Insulation') ? '#e8909a' : kind === 'web' ? '#e8e8f0' : kind === 'rope' ? '#b08040' : kind === 'tray' ? '#7fb2c8' : kind === 'cords' ? '#c06030' : kind === 'wires' ? '#404040' : kind === 'cardboard' ? '#c8a050' : kind === 'edge' ? '#c8a050' : kind === 'carpet' ? '#8a7a60' : '#9a9a9a',
          levels: [levels[r.level].id], elevation: elevation(levels[r.level]),
          shapes: [...[r.poly, ...(r.more ?? [])].map(ring => ({ type: 'polygon', points: flat(ring), hole: false })), ...(r.holes ?? []).map(ring => ({ type: 'polygon', points: flat(ring), hole: true }))],
          behaviors: [{ type: 'modifyMovementCost', name: 'Difficult terrain', system: { difficulties: { walk: 2 } } }],
          flags: { underfoot: { battlemap: kind } },
        })))
        ui.notifications.info(`${plan.name}: ${rs.length} ${kind} regions are difficult terrain`)
      })
    }

    // Floors (Define Surface, at the bottom of a level). A token falls when a floor lies below it in its own level, so a floor is
    // listed on every level that should see it. The first version of these had the wrong levels and heights; they are replaced once,
    // after asking (surfaceV 2). Floors the GM added are not touched.
    const SURFACE_V = plan.surfaceV ?? 2
    if (plan.surfaces.length && scene.getFlag('underfoot', 'surfaceV') !== SURFACE_V) {
      const old = scene.regions.filter(r => r.flags?.underfoot?.battlemap === 'surface')
      const yes = !old.length || await foundry.applications.api.DialogV2.confirm({
        window: { title: `${plan.name}: floors` },
        content: `<p>Replace the ${old.length} floor region${old.length === 1 ? '' : 's'} made earlier in ${plan.name} with corrected ones? The first ones had the wrong levels, so tokens never fell.</p>`,
      })
      if (yes) {
        if (old.length) await scene.deleteEmbeddedDocuments('Region', old.map(r => r.id))
        for (const k of [...built]) if (k.startsWith('surface:')) built.delete(k)
        const flat = ring => ring.flat().map((v, i) => v + (i % 2 ? sceneY : sceneX))
        await scene.createEmbeddedDocuments('Region', plan.surfaces.map(sf => ({
          name: `${sf.name} (floor)`, color: '#c8a050', levels: sf.levels.map(k => levels[k].id),
          elevation: { bottom: levels[sf.level].elevation.bottom, top: levels[sf.level].elevation.top, topInclusive: true },
          shapes: [{ type: 'polygon', points: flat(sf.poly), hole: false }, ...(sf.more ?? []).map(r => ({ type: 'polygon', points: flat(r), hole: false })), ...sf.holes.map(h => ({ type: 'polygon', points: flat(h), hole: true }))],
          behaviors: [{ type: 'defineSurface', name: 'Define Surface', system: { placement: 'bottom', light: false, move: true, sight: false, sound: false, occlusion: false, exposure: false, culling: false } }],
          flags: { underfoot: { battlemap: 'surface' } },
        })))
        await scene.setFlag('underfoot', 'built', [...built])
        await scene.setFlag('underfoot', 'surfaceV', SURFACE_V)
        ui.notifications.info(`${plan.name}: ${plan.surfaces.length} floors set`)
      }
    }

    // Falling needs a floor below the token in the token's own level. A floor made for a lower level only (the gap floor) is added to
    // the level above it, after asking; and a hole shape left off the map in a floor region goes. Once.
    if (plan.fixFalling) await once('fixFalling', async () => {
      const fx = plan.fixFalling
      const [x0, y0, x1, y1] = fx.box
      const within = pts => pts.every((v, i) => (i % 2 ? v - sceneY >= y0 && v - sceneY <= y1 : v - sceneX >= x0 && v - sceneX <= x1))
      const surfaces = scene.regions.filter(r => r.behaviors.some(b => b.type === 'defineSurface' && !b.disabled))
      const gap = surfaces.filter(r => r.levels.size === 1 && r.levels.has(levels[fx.from].id) && r.shapes.length && r.shapes.every(sh => sh.type === 'polygon' && within(sh.points)))
      const [w, h] = fx.bounds
      const outside = ([x, y]) => x - sceneX < 0 || x - sceneX > w || y - sceneY < 0 || y - sceneY > h
      const isStray = sh => sh.hole && sh.type === 'polygon' && sh.points.length && Array.from({ length: sh.points.length / 2 }, (_, i) => [sh.points[2 * i], sh.points[2 * i + 1]]).every(outside)
      const strays = surfaces.map(r => [r, new Set(r.shapes.flatMap((sh, i) => isStray(sh) ? [i] : []))]).filter(([, drop]) => drop.size)
      if (!gap.length && !strays.length) return
      const yes = await foundry.applications.api.DialogV2.confirm({
        window: { title: `${plan.name}: falling` },
        content: `<p>Add the ${levels[fx.add].name} level to ${gap.length} gap floor region${gap.length === 1 ? '' : 's'}${strays.length ? ` and remove ${strays.reduce((n, [, drop]) => n + drop.size, 0)} stray hole shape${strays.length === 1 ? '' : 's'} lying off the map` : ''}, so a token on ${levels[fx.add].name} over the gap falls?</p>`,
      })
      if (!yes) return
      for (const r of gap) await r.update({ levels: [levels[fx.from].id, levels[fx.add].id] })
      for (const [r, drop] of strays) await r.update({ shapes: r.toObject().shapes.filter((sh, i) => !drop.has(i)) })
      ui.notifications.info(`${plan.name}: gap floor now seen from ${levels[fx.add].name}`)
    })

    // Darkness: the darkness level is overridden inside the shape (0 is daylight, 1 is black). Added once; the GM sets the level in Foundry.
    for (const dk of plan.darkness) await once(`darkness:${dk.name}`, async () => {
      const flat = ring => ring.flat().map((v, i) => v + (i % 2 ? sceneY : sceneX))
      const own = (dk.levels ?? [dk.level]).map(k => levels[k])
      await scene.createEmbeddedDocuments('Region', [{
        name: `${dk.name} (darkness)`, color: '#202040', levels: own.map(l => l.id),
        elevation: { bottom: Math.min(...own.map(l => l.elevation.bottom)), top: Math.max(...own.map(l => l.elevation.top)), topInclusive: true },
        shapes: [{ type: 'polygon', points: flat(dk.poly), hole: false }],
        behaviors: [{ type: 'adjustDarknessLevel', name: 'Darkness', system: { mode: 0, modifier: dk.modifier } }],
        flags: { underfoot: { battlemap: 'darkness' } },
      }])
      ui.notifications.info(`${plan.name}: darkness region added (${dk.modifier})`)
    })

    // Ladders: one Change Level square at the foot, joining only the two levels the ladder stops on.
    for (const ld of plan.ladders) await once(`ladder:${ld.name}`, async () => {
      const [lo, hi] = ld.levels.map(k => levels[k]).sort((p, q) => p.elevation.bottom - q.elevation.bottom)
      await scene.createEmbeddedDocuments('Region', [{
        name: `${ld.name} (foot)`, color: '#fe6c0b', levels: [lo.id, hi.id], elevation: { bottom: lo.elevation.bottom, top: hi.elevation.top, topInclusive: true },
        shapes: [{ type: 'rectangle', x: ld.foot[0] + sceneX, y: ld.foot[1] + sceneY, width: GRID, height: GRID, rotation: 0, hole: false }],
        behaviors: [{ type: 'changeLevel', name: '', system: { movementActions: ['walk', 'fly', 'swim', 'burrow', 'crawl', 'climb', 'jump', 'blink'] } }],
        flags: { underfoot: { battlemap: 'ladder-foot' } },
      }])
      ui.notifications.info(`${plan.name}: ladder foot added (${ld.name})`)
    })

    // Crossings: a trigger square on each side teleports the token to the landing beside the other side's trigger.
    for (const link of plan.links) await once(`link:${link.name}`, async () => {
      // Already there (the GM may have moved it): never added again, never moved.
      if (scene.regions.some(r => r.flags?.underfoot?.battlemap === 'crossing' && r.name.startsWith(`${link.name} (`))) return
      const square = ([x, y]) => ({ type: 'rectangle', x: x + sceneX, y: y + sceneY, width: GRID, height: GRID, rotation: 0, hole: false })
      const sides = [link.a, link.b]
      const lands = sides.map(() => foundry.utils.randomID())
      const regions = sides.map((s, k) => ({ _id: lands[k], name: `Landing: ${link.name} (${levels[s.level].name})`, color: '#22aa55', levels: [levels[s.level].id],
        elevation: elevation(levels[s.level]), shapes: [square(s.land)], behaviors: [], flags: { underfoot: { battlemap: 'landing' } } }))
      sides.forEach((s, k) => regions.push({
        name: `${link.name} (${levels[s.level].name})`, color: '#fe6c0b', levels: [levels[s.level].id], elevation: elevation(levels[s.level]), shapes: [square(s.trigger)],
        behaviors: [{ type: 'teleportToken', name: '', system: { destinations: [`Scene.${scene.id}.Region.${lands[1 - k]}`], placement: 'center', snap: true, choice: false, revealed: false } }],
        flags: { underfoot: { battlemap: 'crossing' } },
      }))
      await scene.createEmbeddedDocuments('Region', regions, { keepId: true })
      ui.notifications.info(`${plan.name}: crossing added (${link.name})`)
    })
  } catch (error) {
    console.error(`reload scenes: ${plan.name}`, error)
    ui.notifications.error(`reload scenes: ${plan.name} failed: ` + error.message, { permanent: true })
  }
} catch (error) {
  console.error('reload scenes: battlemaps', error)
  ui.notifications.error('reload scenes: battlemaps failed: ' + error.message, { permanent: true })
}
