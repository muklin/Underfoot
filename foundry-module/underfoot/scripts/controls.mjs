// The numpad (the D-pad) moves the controlled token in eight directions: 4 7 8 9 6 3 2 1 round the compass. The arrow keys pan the map,
// as in Foundry, and the W, A, S, D keys no longer move tokens. Two settings per user: the numpad, and W, A, S, D (off).
// Foundry's movement is bound to W, A, S, D, so the numpad keys are caught first and sent on as those keys.

import { holder, isWasd, keyOf, numpadCodes } from './controls-logic.mjs'

const ID = 'underfoot'
const typing = target => target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"], .ProseMirror')
const keys = holder()

function send(type, code, { repeat = false, shiftKey = false } = {}) {
  const event = new KeyboardEvent(type, { code, key: keyOf(code), repeat, shiftKey, bubbles: true, cancelable: true })
  event.underfootSent = true
  window.dispatchEvent(event)
}

function relay(event) {
  if (event.underfootSent || typing(event.target)) return
  const up = event.type === 'keyup'

  // The numpad: its keys move the token.
  const codes = numpadCodes(event)
  if (codes && game.settings.get(ID, 'dpadMoves')) {
    event.preventDefault()
    event.stopImmediatePropagation()
    if (up) for (const c of keys.up(event.code)) send('keyup', c, { shiftKey: event.shiftKey })
    else for (const [c, repeat] of keys.down(event.code, codes)) send('keydown', c, { repeat, shiftKey: event.shiftKey })
    return
  }

  // The real W, A, S, D do nothing unless the user turns them back on.
  if (isWasd(event) && !game.settings.get(ID, 'wasdMoves')) event.stopImmediatePropagation()
}

Hooks.once('init', () => {
  game.settings.register(ID, 'dpadMoves', {
    name: 'Numpad (D-pad) moves the token',
    hint: 'The numpad keys 8, 2, 4, 6 and the diagonals 7, 9, 1, 3 move the controlled token. The arrow keys pan the map.',
    scope: 'client', config: true, type: Boolean, default: true,
  })
  game.settings.register(ID, 'wasdMoves', {
    name: 'W, A, S, D move the token',
    hint: 'Off: the W, A, S, D keys do nothing, so only the numpad moves tokens. On: Foundry\'s own behaviour.',
    scope: 'client', config: true, type: Boolean, default: false,
  })
})

Hooks.once('ready', () => {
  window.addEventListener('keydown', relay, true)
  window.addEventListener('keyup', relay, true)
})
