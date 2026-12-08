// A character for every Player: made when they join, and for any Player already here without one.

export const ID = 'underfoot'

export function characterData(user) {
  return {
    name: user.name,
    type: 'character',
    ownership: { default: 0, [user.id]: 3 },
    flags: { [ID]: { player: user.id } },
  }
}

// Makes the character if the Player has none, and sets it as theirs. A character they already own is kept.
export async function ensureCharacter(user, { actors = game.actors, create = data => Actor.implementation.create(data) } = {}) {
  if (user.isGM) return null
  if (user.character) return user.character
  const owned = actors.find(a => a.type === 'character' && a.ownership?.[user.id] === 3)
  const actor = owned ?? await create(characterData(user))
  await user.update({ character: actor.id })
  return actor
}

if (typeof Hooks !== 'undefined') {
  // One Gamemaster does it, so two never make a character each.
  const mine = () => game.users.activeGM?.id === game.user.id
  const run = user => ensureCharacter(user).catch(error => {
    console.error('underfoot | no character made', error)
    ui.notifications.warn(`Underfoot: no character made for ${user.name}: ${error.message}`)
  })
  Hooks.once('ready', async () => {
    if (mine()) for (const user of game.users) await run(user)
  })
  Hooks.on('createUser', user => { if (mine()) run(user) })
  // A Player who logs in without one gets one then, so the Gamemaster need not reload.
  Hooks.on('userConnected', (user, connected) => { if (connected && mine()) run(user) })
}
