// "Find the best quote", alone, for trying on this page: a claim, a passage, and where the card was cut, shown only once
// you've cut it yourself. In Scythe the passages and the cuts are your team's own (scythe-web, features/29); here there
// is one passage in the public domain and one cut for each claim, ours. Nothing is saved or sent.

const $ = (id) => document.getElementById(id)
const el = (tag, cls, text) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  return e
}

const CITE = 'Henry David Thoreau, “On the Duty of Civil Disobedience,” 1849'
const PASSAGE = 'If the injustice is part of the necessary friction of the machine of government, let it go, let it go: perchance it will wear smooth—certainly the machine will wear out. If the injustice has a spring, or a pulley, or a rope, or a crank, exclusively for itself, then perhaps you may consider whether the remedy will not be worse than the evil; but if it is of such a nature that it requires you to be the agent of injustice to another, then I say, break the law. Let your life be a counter-friction to stop the machine. What I have to do is to see, at any rate, that I do not lend myself to the wrong which I condemn. As for adopting the ways which the State has provided for remedying the evil, I know not of such ways. They take too much time, and a man’s life will be gone.'
const CLAIMS = [
  { tag: 'A law that makes you wrong someone else should be broken', cut: 'if it is of such a nature that it requires you to be the agent of injustice to another, then I say, break the law.' },
  { tag: 'Legal remedies come too late', cut: 'As for adopting the ways which the State has provided for remedying the evil, I know not of such ways. They take too much time, and a man’s life will be gone.' },
]
const MATCH = 0.7 // the share of words two cuts have in common to count as the same, as in Scythe

const words = PASSAGE.split(' ')
/** Where a stretch of the passage is, in words: [first, one past the last]. */
const place = (text) => { const a = PASSAGE.slice(0, PASSAGE.indexOf(text)).split(' ').length - 1; return [a, a + text.split(' ').length] }
const share = ([a, b], [x, y]) => { const both = Math.max(0, Math.min(b, y) - Math.max(a, x)); return both / (b - a + y - x - both) }
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`

const root = $('play-demo')
let at = 0

function find() {
  const claim = CLAIMS[at]
  let cut = null, from = null, to = null, moved = false, key = 0, anchor = null
  const text = el('p', 'play-words')
  text.tabIndex = 0
  text.setAttribute('role', 'application')
  text.setAttribute('aria-label', 'The passage. Arrow keys move, Shift and the arrows choose, Enter cuts.')
  const spans = words.map((w, i) => { const s = el('span', '', w); s.dataset.i = i; text.append(s, i < words.length - 1 ? ' ' : ''); return s })
  const count = el('p', '', 'Nothing chosen yet.')
  count.setAttribute('role', 'status')
  const go = el('button', 'action', 'Cut it')
  go.type = 'button'
  go.disabled = true

  const choose = (r) => {
    cut = r
    spans.forEach((s, i) => s.classList.toggle('sel', !!r && i >= r[0] && i < r[1]))
    const n = r ? r[1] - r[0] : 0
    count.textContent = n ? `${plural(n, 'word')}, about ${plural(Math.max(1, Math.round((n / 150) * 60)), 'second')} aloud.` : 'Nothing chosen yet.'
    go.disabled = !n
  }
  const range = (x, y) => [Math.min(x, y), Math.max(x, y) + 1]
  const near = (e) => {
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-i]')
    if (hit && text.contains(hit)) return +hit.dataset.i
    let best = to, least = Infinity
    spans.forEach((s, i) => { for (const r of s.getClientRects()) {
      const d = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom) * 4 + Math.max(r.left - e.clientX, 0, e.clientX - r.right)
      if (d < least) { least = d; best = i }
    } })
    return best
  }
  let before = null
  text.addEventListener('pointerdown', (e) => {
    if (e.button) return
    before = cut
    to = 0
    from = to = near(e)
    moved = false
    text.setPointerCapture(e.pointerId)
    if (e.pointerType === 'mouse') e.preventDefault()
    text.focus({ preventScroll: true })
  })
  text.addEventListener('pointermove', (e) => { if (from === null) return; const i = near(e); if (i !== to) { to = i; moved = true; choose(range(from, to)) } })
  text.addEventListener('pointerup', () => {
    if (from !== null && !moved) { // a tap moves the nearer edge there; the first one takes the sentence
      if (cut) choose(Math.abs(from - cut[0]) < Math.abs(from - cut[1] + 1) ? [from, cut[1]] : [cut[0], from + 1])
      else {
        let a = from, b = from
        while (a > 0 && !/[.?!]$/.test(words[a - 1])) a--
        while (b < words.length - 1 && !/[.?!]$/.test(words[b])) b++
        choose([a, b + 1])
      }
    }
    from = null
  })
  text.addEventListener('pointercancel', () => { from = null; choose(before) }) // the finger was scrolling the page
  text.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 10, ArrowUp: -10 }[e.key]
    if (step) {
      e.preventDefault()
      if (!e.shiftKey) anchor = null
      else anchor ??= key
      key = Math.max(0, Math.min(words.length - 1, key + step))
      spans.forEach((s, i) => s.classList.toggle('at', i === key))
      if (anchor !== null) choose(range(anchor, key))
    } else if (e.key === 'Enter' && cut) { e.preventDefault(); show(cut) }
  })
  text.addEventListener('blur', () => spans.forEach((s) => s.classList.remove('at')))
  go.addEventListener('click', () => show(cut))
  root.replaceChildren(el('p', 'card-tag', claim.tag), el('p', '', 'Drag across the words that prove it best.'), text, el('p', '', CITE), count, go)
}

function show(cut) {
  const ours = place(CLAIMS[at].cut), same = share(cut, ours), percent = `${Math.round(same * 100)}%`
  const text = el('p', 'play-words still')
  words.forEach((w, i) => {
    const n = (i >= cut[0] && i < cut[1]) + (i >= ours[0] && i < ours[1]), next = (i + 1 >= cut[0] && i + 1 < cut[1]) + (i + 1 >= ours[0] && i + 1 < ours[1])
    const s = el('span', ['', 't-u', 't-hl'][n], n && next ? `${w} ` : w)
    text.append(s, n && next ? '' : ' ')
  })
  const said = same === 1 ? 'You cut exactly the words we did.'
    : same >= MATCH ? `Your cut and ours share ${percent} of their words. Between two teammates, that would settle it.`
      : same ? `Your cut and ours share ${percent} of their words. In Scythe, you’d now choose the one you’d read in a round.`
        : 'You cut it somewhere else entirely. In Scythe, you’d now choose the one you’d read in a round.'
  const note = el('p', 'note', said)
  note.setAttribute('role', 'status')
  note.tabIndex = -1
  const on = el('button', 'action', at + 1 < CLAIMS.length ? 'Same text, next claim' : 'Start again')
  on.type = 'button'
  on.addEventListener('click', () => { at = (at + 1) % CLAIMS.length; find(); root.querySelector('.play-words').focus({ preventScroll: true }) })
  root.replaceChildren(el('p', 'card-tag', CLAIMS[at].tag), note, text, el('p', '', 'A thin line is one cut, a heavy line both.'), on)
  note.focus({ preventScroll: true })
}

if (root) find()
