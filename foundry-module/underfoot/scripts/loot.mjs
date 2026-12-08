// Loot on death: a creature marked for loot becomes an Item Piles pile when it drops to 0 HP.
// The pile holds what the creature carries: its currency and its items.

export const ID = 'underfoot'
export const FLAG = 'lootOnDeath'

// True when a marked creature is down and is not already a pile.
export function dropsLoot({ hp, marked, pile }) {
  return Boolean(marked) && !pile && hp <= 0
}

// Marks or unmarks tokens. The Scene import marks the creatures that carry loot.
export async function markForLoot(tokens, marked = true) {
  for (const token of [tokens].flat()) {
    const doc = token.document ?? token
    await (marked ? doc.setFlag(ID, FLAG, true) : doc.unsetFlag(ID, FLAG))
  }
}

// Turns the creature's tokens into piles where they are marked and down.
export async function lootDownedTokens(actor, { api = game.itempiles?.API } = {}) {
  if (!api) return []
  const hp = actor.system.attributes.hp.value
  const tokens = actor.isToken ? [actor.token] : actor.getActiveTokens(true, true)
  const down = tokens.filter(token => dropsLoot({
    hp, marked: token.getFlag(ID, FLAG), pile: api.isValidItemPile(token),
  }))
  if (down.length) await api.turnTokensIntoItemPiles(down)
  return down
}

if (typeof Hooks !== 'undefined') {
  Hooks.on('updateActor', async (actor, changes) => {
    if (!foundry.utils.hasProperty(changes, 'system.attributes.hp.value')) return
    // One Gamemaster does it, and only where Item Piles is on.
    if (game.user !== game.users.activeGM || !game.modules.get('item-piles')?.active) return
    await lootDownedTokens(actor)
  })
  Hooks.once('ready', () => { game.modules.get(ID).api = { markForLoot } })
}
