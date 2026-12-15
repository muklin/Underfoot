// The numpad is the D-pad: it moves a token in eight directions. Its keys are turned into Foundry's W, A, S, D move keys (a diagonal
// is two of them held together) before Foundry sees them, so they never pan the map, and the real W, A, S, D keys are held back, so
// only the numpad moves tokens. The arrow keys keep Foundry's own job: they pan the map.

const NUMPAD = {
  Numpad8: ['KeyW'], Numpad2: ['KeyS'], Numpad4: ['KeyA'], Numpad6: ['KeyD'],
  Numpad7: ['KeyW', 'KeyA'], Numpad9: ['KeyW', 'KeyD'], Numpad1: ['KeyS', 'KeyA'], Numpad3: ['KeyS', 'KeyD'],
}
const KEY = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' }

// The move keys a numpad press stands for, or null to leave the event alone. Ctrl, Alt and Meta with a numpad key are other shortcuts.
export function numpadCodes(event) {
  if (event.ctrlKey || event.altKey || event.metaKey) return null
  return NUMPAD[event.code] ?? null
}

// True for a real W, A, S or D press that should do nothing: no Ctrl, Alt, Meta or Shift held.
export function isWasd(event) {
  return !!KEY[event.code] && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey
}

export const keyOf = code => KEY[code]

// Keys held down by the numpad, counted, so two numpad keys that share a move key (8 and 7 both hold W) release it only when both are up.
// down() and up() return the move keys to send a key-down or a key-up for: [code, repeat] and code.
export function holder() {
  const count = new Map()
  const held = new Map()          // numpad code -> its move keys, as pressed
  return {
    down(numpad, codes) {
      const sent = []
      if (held.has(numpad)) { for (const c of held.get(numpad)) sent.push([c, true]); return sent }
      held.set(numpad, codes)
      for (const c of codes) { sent.push([c, count.has(c)]); count.set(c, (count.get(c) ?? 0) + 1) }
      return sent
    },
    up(numpad) {
      const released = []
      for (const c of held.get(numpad) ?? []) {
        const n = count.get(c) - 1
        if (n <= 0) { count.delete(c); released.push(c) } else count.set(c, n)
      }
      held.delete(numpad)
      return released
    },
    get size() { return count.size },
  }
}
