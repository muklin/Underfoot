// Frondfall: two tunnel crossings ("Tunnel: ladder", "Tunnel: right end") send the token to a landing square on the ground that is gone,
// so stepping on them does nothing. The ground side is made again, once, after asking: a trigger square at the same spot as the tunnel's
// own (the way "Tunnel: hole" is) and a landing square beside it, and the tunnel trigger is pointed at the new landing.
// Nothing the GM has placed is moved.
try {
  const scene = game.scenes.find(s => s.name === 'Frondfall' && s.levels.some(l => l.background?.src === 'Scenes/frondfall/sub.webp'))
  if (scene && !scene.getFlag('underfoot', 'crossingRepair')) {
    const NAMES = ['Tunnel: ladder', 'Tunnel: right end']
    const ordered = [...scene.levels].sort((p, q) => p.elevation.bottom - q.elevation.bottom)
    const [tunnels, ground] = ordered
    const crossing = r => r.flags?.underfoot?.frondfall === 'crossing'
    const lostTarget = r => r.behaviors.some(b => b.type === 'teleportToken' && b.system.destinations.some(d => !scene.regions.has(d.split('.').at(-1))))
    const broken = scene.regions.filter(r => crossing(r) && r.levels.has(tunnels.id) && NAMES.some(n => r.name.startsWith(`${n} (`)) && lostTarget(r))
    if (broken.length) {
      const yes = await foundry.applications.api.DialogV2.confirm({
        window: { title: 'Frondfall: tunnel crossings' },
        content: `<p>${broken.map(r => r.name.replace(/ \(.*$/, '')).join(' and ')}: the ground square they lead to is gone. Make the ground side again, at the same spot as the tunnel square?</p>`,
      })
      if (yes) {
        const elevation = level => ({ bottom: level.elevation.bottom, top: level.elevation.top, topInclusive: true })
        for (const trig of broken) {
          const base = trig.name.replace(/ \(.*$/, '')
          const ownLanding = scene.regions.find(r => r.name === `Landing: ${base} (${tunnels.name})` || r.name.startsWith(`Landing: ${base} (`) && r.levels.has(tunnels.id))
          const rect = region => region.shapes[0].toObject()
          const landId = foundry.utils.randomID()
          const mk = (name, color, level, shape, extra) => ({ name, color, levels: [level.id], elevation: elevation(level), shapes: [shape], behaviors: [], flags: { underfoot: { frondfall: extra, v: 3 } } })
          const landing = { _id: landId, ...mk(`Landing: ${base} (${ground.name})`, '#22aa55', ground, rect(ownLanding ?? trig), 'landing') }
          const groundTrigger = mk(`${base} (${ground.name})`, '#fe6c0b', ground, rect(trig), 'crossing')
          if (ownLanding) groundTrigger.behaviors = [{ type: 'teleportToken', name: '', system: { destinations: [ownLanding.uuid], placement: 'center', snap: true, choice: false, revealed: false } }]
          await scene.createEmbeddedDocuments('Region', [landing, groundTrigger], { keepId: true })
          const tele = trig.behaviors.find(b => b.type === 'teleportToken')
          await tele.update({ 'system.destinations': [`Scene.${scene.id}.Region.${landId}`] })
        }
        ui.notifications.info(`Frondfall: ground side made for ${broken.length} tunnel crossings`)
      }
    }
    await scene.setFlag('underfoot', 'crossingRepair', true)
  }
} catch (error) {
  console.error('reload scenes: Frondfall crossing repair', error)
  ui.notifications.error('reload scenes: Frondfall crossing repair failed: ' + error.message, { permanent: true })
}
