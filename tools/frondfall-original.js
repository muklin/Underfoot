// The first Frondfall reload block (levels, walls, crossings, litter), kept for history. Frondfall is done and no longer in reload scenes.
// Frondfall: the village map, in the folder Villages, with four levels: the tunnels under the litter (-10 ft), the ground
// (0), the tunnels and platforms behind the stumps (10, seen only from itself) and the overhead leaves (20). Made once.
// Walls (art/Villages/Frondfall/frondfall-walls.json, tools/frondfall-walls.py) stop movement only, so sight runs over them.
// There is one Frondfall: an older empty one is replaced by this (after asking), and Home hotspots are pointed at the new one.
try {
  ui.notifications.info('reload scenes: Frondfall')
  const PLAN = {"images":{"sub":"frondfall_sub.jpeg","gnd":"frondfall_gnd.jpeg","behind":"frondfall_behind.png","overhead":"frondfall_overhead.png"},"size":[1344,756],"note":"Pixels of the pictures. Move-only walls: they stop a token, not sight. Traced by eye and by brightness.","sub":[[[330.0,313.0],[331.0,310.0],[335.0,306.7],[348.0,303.7],[355.0,300.3],[369.0,308.0],[378.7,316.3],[386.3,316.3],[399.0,312.7],[421.3,300.7],[421.3,295.3],[418.3,289.0],[418.3,278.3],[422.0,269.7],[425.0,266.3],[435.3,265.0],[441.3,267.0],[457.7,267.7],[473.3,281.0],[495.7,295.0],[534.3,330.3],[570.3,350.3],[579.3,361.0],[581.0,375.0],[577.3,377.0],[562.3,373.7],[533.3,362.3],[510.7,350.0],[494.0,349.7],[474.0,351.7],[454.7,360.7],[447.7,370.3],[446.7,383.0],[448.3,391.7],[454.3,405.3],[455.7,414.3],[459.3,420.0],[470.3,425.0],[537.3,425.7],[554.3,433.0],[555.0,437.3],[551.0,444.3],[525.0,467.0],[494.3,511.3],[486.3,518.0],[452.7,534.7],[422.3,542.0],[415.3,545.7],[400.0,558.0],[389.3,562.7],[362.7,564.7],[356.3,567.7],[313.0,578.0],[299.0,586.3],[296.3,589.3],[295.7,595.3],[291.7,598.0]],[[380.7,139.3],[407.7,150.7],[427.0,162.7],[438.7,168.0],[449.3,178.7],[462.7,202.7],[482.7,227.7],[523.3,255.0],[545.7,267.7],[550.7,276.7],[559.3,285.3],[591.7,309.0],[631.3,325.7],[640.0,325.7],[640.3,314.0],[650.3,304.7],[659.7,301.7],[662.3,299.0],[662.7,289.7],[666.0,279.7],[666.7,269.3],[659.3,252.0],[654.7,235.7],[655.0,209.7],[659.3,178.3],[664.0,163.7],[671.0,154.3],[691.7,142.0],[702.0,140.0],[713.7,141.0],[724.7,149.0],[731.3,159.3],[733.0,197.0],[728.3,208.3],[718.3,224.0],[716.7,230.7],[716.7,250.0],[721.3,267.7],[722.0,276.0],[725.0,283.3],[733.3,294.7],[747.3,303.0],[775.3,303.7],[790.7,297.0],[805.0,294.3],[829.0,285.3],[839.3,284.7],[846.7,281.7],[866.0,281.0],[874.0,277.3],[882.3,275.7],[906.7,274.3],[913.7,272.0],[933.7,270.7],[945.7,261.7],[948.7,250.7],[948.3,241.3],[942.3,230.7],[935.7,228.7]],[[366.3,159.3],[395.7,201.7],[395.7,210.0],[390.3,225.7],[384.0,231.3],[374.3,246.7],[360.7,249.3],[342.3,259.0],[334.3,265.3],[329.3,271.0],[317.7,292.7],[312.7,298.3]],[[940.0,228.0],[975.0,216.0],[1010.0,210.0],[1045.0,197.0],[1075.0,178.0],[1105.0,155.0],[1133.0,137.0],[1165.0,128.0],[1200.0,122.0],[1230.0,122.0],[1255.0,130.0],[1250.0,140.0],[1225.0,150.0],[1195.0,158.0],[1165.0,170.0],[1140.0,188.0],[1110.0,213.0],[1085.0,236.0],[1050.0,262.0],[1020.0,283.0],[985.0,296.0],[950.0,300.0],[915.0,308.0],[880.0,318.0],[840.0,328.0],[800.0,342.0],[770.0,358.0],[755.0,372.0],[742.0,392.0],[735.0,415.0],[728.0,445.0],[729.0,470.0],[733.0,480.0],[747.0,490.0],[757.0,503.0],[767.0,517.0],[770.0,530.0],[765.0,545.0],[750.0,553.0]],[[750.0,553.0],[725.0,535.0],[706.0,515.0],[693.0,492.0],[689.0,469.0],[660.0,468.0],[630.0,470.0],[610.0,478.0],[596.0,486.0],[574.0,505.0],[551.0,531.0],[529.0,556.0],[492.0,572.0],[437.0,587.0],[381.0,601.0],[333.0,613.0],[305.0,610.0],[292.0,598.0]],[[330.0,313.0],[312.7,298.3]],[[380.7,139.3],[366.3,159.3]],[[940.0,228.0],[935.7,228.7]]],"behind":[[[150,303],[134,304],[121,310],[113,317],[105,331],[102,355],[105,367],[116,384],[113,400],[99,422],[88,448],[81,452],[72,463],[64,487],[64,503],[68,519],[74,530],[86,541],[76,546],[76,556],[92,585],[105,602],[92,614],[83,629],[80,641],[82,664],[88,677],[101,691],[124,700],[136,700],[150,696],[159,691],[169,681],[178,664],[180,641],[172,619],[159,605],[142,597],[124,596],[107,574],[91,545],[108,544],[120,537],[128,527],[135,509],[136,487],[132,471],[123,456],[110,446],[131,411],[134,396],[136,394],[154,394],[172,384],[183,367],[187,352],[270,360],[277,353],[276,346],[270,342],[184,334],[174,316],[164,308]],[[1284,118],[1275,107],[1264,106],[1233,120],[1199,126],[1141,129],[1107,125],[1052,99],[1005,69],[955,54],[906,46],[811,39],[764,41],[713,53],[634,93],[597,106],[552,109],[498,101],[444,97],[405,102],[365,112],[316,128],[165,158],[125,170],[86,186],[49,214],[46,220],[46,228],[55,245],[62,252],[75,257],[98,302],[105,308],[111,308],[117,303],[118,295],[95,253],[104,238],[103,227],[97,219],[105,213],[130,203],[176,189],[335,157],[372,144],[417,133],[462,130],[544,141],[605,138],[645,124],[726,83],[770,73],[804,71],[899,78],[948,86],[991,99],[1026,122],[1093,155],[1144,162],[1197,159],[1244,151],[1278,135],[1283,129]]],"links":[{"name":"Stair: centipede ladder","kind":"door","level":"behind","gnd":{"trigger":[248,333],"land":[276,320]},"far":{"trigger":[248,333],"land":[220,333]}}],"litter":{"outline":[[245,329],[240,175],[399,207],[442,183],[398,134],[560,150],[640,140],[700,125],[765,170],[765,232],[873,237],[979,230],[954,158],[1073,138],[1096,173],[1120,170],[1125,133],[1180,120],[1214,152],[1260,135],[1344,150],[1344,618],[1240,622],[1215,608],[1160,618],[1100,615],[1050,625],[990,622],[950,628],[940,612],[800,614],[640,600],[520,598],[380,606],[372,540],[240,490],[243,366],[351,321],[341,292]],"holes":[[[736,549],[719,514],[748,491],[787,525],[937,524],[940,606],[800,612],[732,604],[731,581]]]}}
  const GRID = 28
  const BANDS = [
    { key: 'sub', name: 'Level 01 Tunnels (-10 | 0)', bottom: -10, top: 0, src: 'Scenes/frondfall/sub.webp', sees: [] },
    { key: 'gnd', name: 'Level 02 Ground (0 | 10)', bottom: 0, top: 10, src: 'Scenes/frondfall/ground.webp', sees: ['top'] },
    { key: 'behind', name: 'Level 03 Behind the stumps (10 | 20)', bottom: 10, top: 20, src: 'Scenes/frondfall/behind.webp', sees: ['gnd', 'top'] },
    { key: 'top', name: 'Level 04 Overhead leaves (20 | 30)', bottom: 20, top: 30, foreground: 'Scenes/frondfall/overhead.webp', sees: ['gnd'] },
  ]
  const folderNamed = async name => game.folders.find(f => f.type === 'Scene' && f.name === name && !f.folder)
    ?? await Folder.implementation.create({ name, type: 'Scene' })
  const villages = await folderNamed('Villages')
  const isMine = s => s.name === 'Frondfall' && s.levels.some(l => l.background?.src === BANDS[0].src)
  let scene = game.scenes.find(isMine)
  if (!scene) {
    const ids = Object.fromEntries(BANDS.map(b => [b.key, foundry.utils.randomID()]))
    const levels = BANDS.map((b, i) => ({
      _id: ids[b.key], name: b.name, sort: i, elevation: { bottom: b.bottom, top: b.top },
      background: { src: b.src ?? null }, foreground: { src: b.foreground ?? null },
      visibility: { levels: b.sees.map(k => ids[k]) },
    }))
    scene = await Scene.implementation.create({
      name: 'Frondfall', folder: villages.id, backgroundColor: '#000000', width: 1344, height: 756, padding: 0.25, active: false, navigation: true,
      grid: { type: 0, size: GRID, style: 'solidLines', thickness: 1, color: '#000000', alpha: 0.2, distance: 5, units: 'ft' },
      tokenVision: true, fog: { mode: 0 }, environment: { globalLight: { enabled: true, alpha: 0.5, bright: false, coloration: 1, luminosity: 0 } },
      levels, initialLevel: ids.gnd,
    }, { blReviewed: true })
    ui.notifications.info('Made the scene Frondfall in Villages')
  }
  if (scene.folder?.id !== villages.id || !scene.navigation) await scene.update({ folder: villages.id, navigation: true })
  // Black behind the picture, once: the padding and any clear part of a level show this, not Foundry's grey. Not set again.
  if (!scene.getFlag('underfoot', 'blackBackground')) await scene.update({ backgroundColor: '#000000', 'flags.underfoot.blackBackground': true })

  // Any other scene called Frondfall (the empty village map made by hand) gives way to this one.
  const others = game.scenes.filter(s => s.name === 'Frondfall' && s.id !== scene.id)
  if (others.length) {
    const what = s => `${s.regions.size} regions, ${s.walls.size} walls, ${s.tokens.size} tokens, ${s.notes.size} notes, ${s.drawings.size} drawings, ${s.tiles.size} tiles`
    const yes = await foundry.applications.api.DialogV2.confirm({
      window: { title: 'One Frondfall' },
      content: `<p>Delete for good the other scene${others.length > 1 ? 's' : ''} named Frondfall (${others.map(what).join('; ')})? The one with four levels replaces ${others.length > 1 ? 'them' : 'it'}; Home hotspots are pointed at it.</p>`,
    })
    if (yes) {
      for (const old of others) {
        for (const s of game.scenes) {
          const fix = s.drawings.filter(d => d.flags?.underfoot?.hotspot?.link === old.uuid).map(d => ({ _id: d.id, 'flags.underfoot.hotspot.link': scene.uuid }))
          if (fix.length) await s.updateEmbeddedDocuments('Drawing', fix)
        }
        await old.delete()
      }
      ui.notifications.info('Frondfall: the older scene is deleted; one is left, in Villages')
    }
  }

  // Levels are found by their pictures, so the GM can change their heights (and add levels between them).
  const levels = Object.fromEntries(BANDS.map(b => [b.key, scene.levels.find(l => (b.src && l.background?.src === b.src) || (b.foreground && l.foreground?.src === b.foreground))]))
  if (Object.values(levels).some(l => !l)) throw new Error('Frondfall does not have its four levels; delete the scene and run again')
  const { sceneX = 0, sceneY = 0 } = scene.dimensions ?? {}
  const wall = (c, level, tag) => ({ c: [c[0] + sceneX, c[1] + sceneY, c[2] + sceneX, c[3] + sceneY], dir: 0, door: 0, move: 20, sight: 0, light: 0, sound: 0, levels: [level.id], flags: { underfoot: { frondfall: tag } } })

  // Tunnel walls (level 1) run along the edge of the dirt path. The first try followed the edge of the picture: those go.
  const SUB = 'tunnel-path'
  const staleSub = scene.walls.filter(w => w.flags?.underfoot?.frondfall && w.flags.underfoot.frondfall !== SUB && w.levels.has(levels.sub.id))
  if (staleSub.length) await scene.deleteEmbeddedDocuments('Wall', staleSub.map(w => w.id))
  if (!scene.walls.some(w => w.flags?.underfoot?.frondfall === SUB)) {
    const walls = PLAN.sub.flatMap(line => line.slice(1).map((p, i) => wall([...line[i], ...p], levels.sub, SUB)))
    await scene.createEmbeddedDocuments('Wall', walls)
    ui.notifications.info(`Frondfall: ${walls.length} tunnel walls added`)
  }

  // Walls round the tunnel floor, decks and bridges behind the stumps (level 3). They stop movement, not sight.
  if (!scene.walls.some(w => w.levels.has(levels.behind.id) && w.flags?.underfoot?.frondfall)) {
    const walls = PLAN.behind.flatMap(ring => ring.map((p, i) => wall([...p, ...ring[(i + 1) % ring.length]], levels.behind, 'behind')))
    await scene.createEmbeddedDocuments('Wall', walls)
    ui.notifications.info(`Frondfall: ${walls.length} walls added behind the stumps`)
  }

  // Crossings between levels (tunnel mouths and doors). Each side has a trigger square that teleports the token, at once, to
  // the landing square of the other side: one square beyond that side's own trigger, so a step straight back returns.
  // (Teleporting does not set off the trigger it lands next to.) They replace the first-try Change Level doors.
  // Only the very first try (Change Level doors, no version) is replaced. Every crossing made since is the GM's to move and is never touched.
  const CROSS_V = 3
  // Taken out at the GM's request: the doors of the acorn on the stump and the green-cap acorn, with their landing squares.
  const REMOVED = ['Door: acorn on the stump', 'Door: green-cap acorn']
  const removed = scene.regions.filter(r => ['door', 'crossing', 'landing'].includes(r.flags?.underfoot?.frondfall) && REMOVED.some(n => r.name.includes(n)))
  if (removed.length) { await scene.deleteEmbeddedDocuments('Region', removed.map(r => r.id)); ui.notifications.info(`Frondfall: ${removed.length} stair regions removed`) }
  const staleCross = scene.regions.filter(r => ['door', 'crossing', 'landing'].includes(r.flags?.underfoot?.frondfall) && r.flags.underfoot.v === undefined)
  if (staleCross.length) await scene.deleteEmbeddedDocuments('Region', staleCross.map(r => r.id))
  // Only the crossings not there yet are made, so the GM's moved ones stay where they are put.
  const missing = PLAN.links.filter(link => !scene.regions.some(r => r.flags?.underfoot?.frondfall === 'crossing' && r.name.startsWith(`${link.name} (`)))
  if (missing.length) {
    const square = ([x, y]) => ({ type: 'rectangle', x: x + sceneX, y: y + sceneY, width: GRID, height: GRID, rotation: 0, hole: false })
    const elevation = level => ({ bottom: level.elevation.bottom, top: level.elevation.top, topInclusive: true })
    const regions = []
    for (const link of missing) {
      const far = levels[link.level]
      const sides = [['gnd', levels.gnd, link.gnd, far, link.far], ['far', far, link.far, levels.gnd, link.gnd]]
      const lands = sides.map(() => foundry.utils.randomID())
      sides.forEach(([tag, level, mine, , ], k) => {
        // The landing square on this side, where the other side's trigger sends the token.
        regions.push({ _id: lands[k], name: `Landing: ${link.name} (${level.name})`, color: '#22aa55', levels: [level.id], elevation: elevation(level),
          shapes: [square(mine.land)], behaviors: [], flags: { underfoot: { frondfall: 'landing', v: CROSS_V } } })
      })
      sides.forEach(([tag, level, mine], k) => {
        regions.push({
          name: `${link.name} (${level.name})`, color: '#fe6c0b', levels: [level.id], elevation: elevation(level), shapes: [square(mine.trigger)],
          behaviors: [{ type: 'teleportToken', name: '', system: { destinations: [`Scene.${scene.id}.Region.${lands[1 - k]}`], placement: 'center', snap: true, choice: false, revealed: false } }],
          flags: { underfoot: { frondfall: 'crossing', v: CROSS_V } },
        })
      })
    }
    await scene.createEmbeddedDocuments('Region', regions, { keepId: true })
    ui.notifications.info(`Frondfall: ${missing.length} crossings added (${missing.map(l => l.name).join(', ')})`)
  }
  // Leaf litter on the ground level is difficult terrain: walking costs double (crawling and climbing follow walking).
  if (!scene.regions.some(r => r.flags?.underfoot?.frondfall === 'litter')) {
    const flat = ring => ring.flat().map((v, i) => v + (i % 2 ? sceneY : sceneX))
    const gnd = levels.gnd
    await scene.createEmbeddedDocuments('Region', [{
      name: 'Leaf litter (difficult terrain)', color: '#b8860b', levels: [gnd.id],
      elevation: { bottom: gnd.elevation.bottom, top: gnd.elevation.top, topInclusive: true },
      shapes: [{ type: 'polygon', points: flat(PLAN.litter.outline), hole: false }, ...PLAN.litter.holes.map(h => ({ type: 'polygon', points: flat(h), hole: true }))],
      behaviors: [{ type: 'modifyMovementCost', name: 'Difficult terrain', system: { difficulties: { walk: 2 } } }],
      flags: { underfoot: { frondfall: 'litter' } },
    }])
    ui.notifications.info('Frondfall: leaf litter is difficult terrain')
  }
} catch (error) {
  console.error('reload scenes: Frondfall', error)
  ui.notifications.error('reload scenes: Frondfall failed: ' + error.message, { permanent: true })
}
