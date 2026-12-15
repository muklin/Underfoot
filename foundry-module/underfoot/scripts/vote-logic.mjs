// Pitch vote rules, free of Foundry (docs/encounter-loop.md). The GM keeps a list of Pitches and
// sends some to a vote. One vote each. The GM breaks ties. Losers stay in the list.

export const emptyBook = () => ({ next: 1, pitches: [], chosen: [] })
export const bookOf = stored => ({ ...emptyBook(), ...stored })

// Adds a Pitch, or changes the one with that id.
export function savePitch(book, { id, title, text = '' }) {
  const clean = { title: String(title ?? '').trim(), text: String(text).trim() }
  if (!clean.title) throw new Error('a Pitch needs a title')
  if (!id) return { ...book, next: book.next + 1, pitches: [...book.pitches, { id: `p${book.next}`, ...clean }] }
  if (!book.pitches.some(p => p.id === id)) throw new Error('that Pitch is gone')
  return { ...book, pitches: book.pitches.map(p => p.id === id ? { id, ...clean } : p) }
}

export const removePitch = (book, id) => ({ ...book, pitches: book.pitches.filter(p => p.id !== id) })

export const voting = vote => vote?.status === 'voting'

// One line of a list: the words on the left, the buttons on the right. Both are HTML.
export const row = (words, buttons = '', attributes = '') => `<li ${attributes} style="display:flex;gap:.75em;align-items:center;margin-bottom:.4em">
  <span style="flex:1">${words}</span><span style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:.25em">${buttons}</span></li>`
export const list = rows => `<ul style="list-style:none;padding:0">${rows.join('')}</ul>`

// The vote holds copies, so editing the list does not change what Players are reading.
export function startVote(book, vote, ids, open) {
  if (voting(vote)) throw new Error('a vote is already running')
  const options = book.pitches.filter(p => ids.includes(p.id)).map(p => ({ ...p }))
  if (options.length < 2) throw new Error('tick at least two Pitches')
  return {
    book: { ...book, next: book.next + 1 },
    vote: { id: `v${book.next}`, status: 'voting', open: Boolean(open), options },
  }
}

// A Yes/No question to the Players. Nothing in the list of Pitches changes.
export function askVote(book, vote, question, open) {
  if (voting(vote)) throw new Error('a vote is already running')
  const asked = String(question ?? '').trim()
  if (!asked) throw new Error('type a question')
  return {
    book: { ...book, next: book.next + 1 },
    vote: { id: `v${book.next}`, status: 'voting', open: Boolean(open), question: asked, options: [{ id: 'yes', title: 'Yes' }, { id: 'no', title: 'No' }] },
  }
}

// Who picked what: from each Player's own mark, if it is for this vote.
export function ballots(vote, users) {
  const picks = {}
  for (const user of users) {
    if (user.isGM || user.mark?.poll !== vote.id) continue
    if (vote.options.some(o => o.id === user.mark.choice)) picks[user.id] = user.mark.choice
  }
  return picks
}

export const tally = (vote, picks) => Object.fromEntries(vote.options.map(o =>
  [o.id, Object.values(picks).filter(choice => choice === o.id).length]))

// The options with the most votes. With no votes, all of them.
export function leaders(vote, picks) {
  const counts = tally(vote, picks)
  const most = Math.max(...Object.values(counts))
  return vote.options.filter(o => counts[o.id] === most)
}

// Ends the vote. A tie needs the GM's `choice`, from among the tied; without it nothing changes.
export function closeVote(book, vote, picks, choice) {
  if (!voting(vote)) throw new Error('no vote is running')
  const top = leaders(vote, picks)
  const winner = top.length === 1 ? top[0] : top.find(o => o.id === choice)
  if (!winner) return { tie: top }
  return {
    book: vote.question ? book : { ...book, pitches: book.pitches.filter(p => p.id !== winner.id), chosen: [...book.chosen, winner] },
    vote: { ...vote, status: 'done', winner: winner.id, counts: tally(vote, picks) },
  }
}
