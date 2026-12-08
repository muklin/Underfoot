// A stand-in for the parts of Foundry the card module touches. For tests.

import { readFileSync } from 'node:fs'

let ids = 0

class Collection extends Map {
  [Symbol.iterator]() { return this.values() }
  get contents() { return [...this.values()] }
  find(test) { return this.contents.find(test) }
  filter(test) { return this.contents.filter(test) }
  map(change) { return this.contents.map(change) }
  get(id, { strict = false } = {}) {
    if (strict && !this.has(id)) throw new Error(`no document ${id}`)
    return super.get(id)
  }
}

// `RealPass` swaps in another class that supplies `pass`.
export function fakeFoundry({ RealPass } = {}) {
  const world = new Collection()

  class Card {
    constructor(data, parent) {
      const { _id, origin, ...rest } = data
      Object.assign(this, { drawn: false, ...structuredClone(rest), parent })
      this.id = _id ?? `card${++ids}`
      this.originId = origin ?? null
    }
    get origin() { return this.originId ? world.get(this.originId) : null }
    get isHome() { return this.parent.type === 'deck' || this.origin === this.parent }
    getFlag(scope, name) { return this.flags?.[scope]?.[name] }
    toObject() {
      const { parent, id, originId, ...data } = this
      return structuredClone({ ...data, _id: id, origin: originId })
    }
  }

  class BaseCards {
    constructor(data) {
      Object.assign(this, data)
      this.id = `stack${++ids}`
      this.cards = new Collection()
    }
    getFlag(scope, name) { return this.flags?.[scope]?.[name] }
    async createEmbeddedDocuments(kind, list) {
      return list.map(data => {
        const card = new Card(data, this)
        if (this.cards.has(card.id)) throw new Error(`card ${card.id} exists in ${this.name}`)
        this.cards.set(card.id, card)
        return card
      })
    }
    async updateEmbeddedDocuments(kind, list) {
      for (const { _id, ...change } of list) Object.assign(this.cards.get(_id, { strict: true }), change)
    }
    async deleteEmbeddedDocuments(kind, list) {
      for (const id of list) {
        this.cards.get(id, { strict: true })
        this.cards.delete(id)
      }
    }
  }

  // The rules `Cards#pass` follows, in short.
  class SimplePass extends BaseCards {
    async pass(to, list) {
      for (const id of list) {
        const card = this.cards.get(id, { strict: true })
        if (this.type === 'deck' && card.drawn) throw new Error('already drawn')
        if (card.origin === to) await to.updateEmbeddedDocuments('Card', [{ _id: id, drawn: false }])
        else {
          await to.createEmbeddedDocuments('Card', [{ ...card.toObject(), origin: card.originId ?? this.id, drawn: true }])
        }
        if (this.type === 'deck') card.drawn = true
        else this.cards.delete(id)
      }
    }
  }

  const Cards = RealPass ? RealPass(BaseCards) : SimplePass
  const hooks = new Map()
  const settings = new Map()
  const options = new Map()
  const chat = []
  const sent = []
  const warnings = []
  let listener

  const users = new Collection([
    ['gm', { id: 'gm', name: 'Host', isGM: true, active: true }],
    ['sam', { id: 'sam', name: 'Sam', isGM: false, active: true }],
    ['kim', { id: 'kim', name: 'Kim', isGM: false, active: true }],
  ])
  Object.defineProperty(users, 'activeGM', { get: () => users.get('gm').active ? users.get('gm') : null })
  const module = {}

  // World items and characters: enough for a card to make an item on a character.
  const items = new Collection()
  const actors = new Collection()
  class FakeActor {
    constructor(data) {
      Object.assign(this, structuredClone(data))
      this.id = `actor${++ids}`
      this.items = []
    }
    testUserPermission(user) { return this.ownership?.[user.id] === 3 }
    async createEmbeddedDocuments(kind, list) {
      return list.map(data => {
        const made = {
          ...structuredClone(data), id: `item${++ids}`,
          delete: async () => { this.items = this.items.filter(i => i !== made) },
        }
        this.items.push(made)
        return made
      })
    }
  }

  const windows = new Set()
  class ApplicationV2 {
    async render() {
      windows.add(this)
      const found = []
      this.element = { querySelector: () => null, querySelectorAll: () => found }
      const result = await this._renderHTML()
      this._replaceHTML(result, { replaceChildren: box => { this.shown = box.innerHTML } })
      this._onRender()
      this.rendered = true
      return this
    }
    _onRender() {}
    async close() { this.rendered = false }
  }

  const add = (name, hook) => hooks.set(name, [...hooks.get(name) ?? [], hook])
  Object.assign(globalThis, {
    Hooks: { once: add, on: add, call: () => true },
    CONST: { SORT_INTEGER_DENSITY: 100000 },
    Cards: Object.assign(Cards, {
      implementation: {
        create: async data => {
          const stack = new Cards(data)
          world.set(stack.id, stack)
          return stack
        },
      },
    }),
    ChatMessage: { implementation: { create: async message => chat.push(message) } },
    Actor: { implementation: { create: async data => { const actor = new FakeActor(data); actors.set(actor.id, actor); return actor } } },
    foundry: {
      applications: { api: { ApplicationV2, DialogV2: { wait: async () => 'deck' } } },
      utils: {
        randomID: () => `id${++ids}`,
        mergeObject: (a, b) => ({ ...a, ...b }),
      },
    },
    document: { createElement: () => ({ innerHTML: '' }) },
    ui: { notifications: { warn: text => warnings.push(text), info: () => {} }, controls: { render: () => {} } },
    fetch: async () => ({
      ok: true,
      json: async () => JSON.parse(readFileSync(
        new URL('../foundry-module/underfoot-cards/data/cards.json', import.meta.url), 'utf8')),
    }),
    game: {
      cards: world,
      items,
      actors,
      users,
      user: users.get('gm'),
      modules: { get: () => module },
      settings: {
        register: (scope, name, config) => { options.set(name, config); settings.set(name, config.default) },
        get: (scope, name) => structuredClone(settings.get(name)),
        set: async (scope, name, value) => {
          settings.set(name, JSON.parse(JSON.stringify(value)))
          options.get(name).onChange?.(value)
        },
      },
      socket: {
        on: (name, handler) => { listener = handler },
        emit: (name, message, to) => sent.push({ message, to }),
      },
    },
  })

  return {
    world, users, chat, sent, warnings, module, windows, items, actors,
    run: (name, ...args) => { for (const hook of hooks.get(name) ?? []) hook(...args) },
    deliver: (message, senderId) => listener(message, senderId),
  }
}
