// A token set to a height follows it to the level of that height. Foundry keeps the token's old level when only
// its elevation changes, and walls and sight go by the level, so a token raised to 40 ft on the ground level
// stays boxed in by the walls below it.

// The level for an elevation: `levels` as [{ id, bottom, top }]. Bottom counts, top does not; above the
// highest level is the highest, below the lowest is the lowest.
export function levelAt(levels, elevation) {
  const sorted = [...levels].sort((a, b) => a.bottom - b.bottom)
  if (!sorted.length || !Number.isFinite(elevation)) return null
  return sorted.find(l => elevation >= l.bottom && elevation < l.top)
    ?? (elevation < sorted[0].bottom ? sorted[0] : sorted.at(-1))
}

if (typeof Hooks !== 'undefined') {
  Hooks.on('preUpdateToken', (token, change) => {
    const levels = token.parent?.levels
    if (!levels || levels.size < 2 || !foundry.utils.hasProperty(change, 'elevation') || 'level' in change) return
    const to = levelAt(levels.contents.map(l => ({ id: l.id, bottom: l.elevation?.bottom ?? 0, top: l.elevation?.top ?? Infinity })), Number(change.elevation))
    if (to && to.id !== token._source.level) change.level = to.id
  })
}
