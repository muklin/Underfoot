// Overhead levels (the leaves above Frondfall, for one): the level's foreground picture is cleared in a circle round each token under it,
// so a Player sees their own surroundings and the rest stays hidden. Foundry's "radial occlusion", turned on for level pictures, which
// have surface occlusion only. The circle is the token's own occlusion radius, raised to the world setting when the token has none.

const ID = 'underfoot'

Hooks.once('init', () => {
  game.settings.register(ID, 'overheadCircle', {
    name: 'Overhead levels clear round the token',
    hint: 'The foreground picture of a level above the tokens (leaves, a ceiling) is cleared in a circle round each token under it.',
    scope: 'world', config: true, type: Boolean, default: true,
    onChange: () => canvas.ready && apply(),
  })
  game.settings.register(ID, 'overheadRadius', {
    name: 'Overhead circle radius',
    hint: 'In scene distance units (feet): 15 is three squares. A token that sets its own occlusion radius keeps it.',
    scope: 'world', config: true, type: Number, default: 15,
    onChange: () => canvas.ready && apply(),
  })
})

const overheads = () => (canvas.primary?.levelTextures ?? []).filter(m => m.name?.endsWith('.foreground') && m.texture?.valid)

function radius(token) {
  const doc = token.document
  if (!doc?.occludable || doc.occludable.radius) return
  doc.updateSource({ occludable: { radius: game.settings.get(ID, 'overheadRadius') } })   // this client only, not saved
}

function apply() {
  const meshes = overheads()
  const on = game.settings.get(ID, 'overheadCircle')
  const RADIAL = CONST.OCCLUSION_MODES.RADIAL
  for (const mesh of meshes) mesh.occlusionMode = on ? mesh.occlusionMode | RADIAL : mesh.occlusionMode & ~RADIAL
  if (on && meshes.length) for (const token of canvas.tokens.placeables) radius(token)
  canvas.perception.update({ refreshOcclusionMask: true, refreshOcclusion: true })
}

Hooks.on('canvasReady', apply)
Hooks.on('refreshToken', token => { if (game.settings.get(ID, 'overheadCircle') && overheads().length) radius(token) })
