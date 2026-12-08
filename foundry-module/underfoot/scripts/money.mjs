// Underfoot money: Poppies, Cogs, Shells (docs/adr/0003-money-poppy-cog-shell-gem.md).
// The rules' copper, silver and gold keep their exchange rates and their place in the data.

export const NAMES = {
  cp: { label: 'Poppy', abbreviation: 'pop' },
  sp: { label: 'Cog', abbreviation: 'cog' },
  gp: { label: 'Shell', abbreviation: 'shl' },
}

// Edits the rules' currency list in place; the sheets and the actor data read the same object.
export function underfootCurrencies(currencies) {
  for (const key of Object.keys(currencies)) if (!(key in NAMES)) delete currencies[key]
  for (const [key, names] of Object.entries(NAMES)) if (currencies[key]) Object.assign(currencies[key], names)
  return currencies
}

if (typeof Hooks !== 'undefined') {
  // After the system has set up its own list.
  Hooks.once('i18nInit', () => underfootCurrencies(CONFIG.DND5E.currencies))
}
