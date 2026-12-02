/* Free, keyless sources: Wikipedia on this day, the year's film list and album list, and the Billboard Hot 100 archive. */
const HOT = 'https://raw.githubusercontent.com/mhollingshead/billboard-hot-100/main/'
const HEAD = { 'Api-User-Agent': 'halation/0.2 (birthday archive)' }
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const MONTH_LABEL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const NEAR = 10
const QUIET = 'the archive didn’t answer for this one.'
const pad = (n) => String(n).padStart(2, '0')
const cut = (t, n) => { t = (t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t }

async function getJSON(url, headers) {
  let last
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(url, headers ? { headers } : undefined)
      if (!res.ok) throw new Error(String(res.status))
      return await res.json()
    } catch (err) {
      last = err
      if (i === 0) await new Promise((r) => setTimeout(r, 500))
    }
  }
  throw last
}

async function wikitext(page) {
  const url = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({
    action: 'parse', page, prop: 'wikitext', format: 'json', origin: '*', redirects: '1',
  })
  const j = await getJSON(url, HEAD)
  if (!j.parse) throw new Error(j.error?.code || 'missing')
  return j.parse.wikitext['*']
}

function section(text, heading) {
  const m = new RegExp(`^==\\s*${heading}\\s*==\\s*$`, 'im').exec(text)
  if (!m) return ''
  const rest = text.slice(m.index + m[0].length)
  const next = rest.search(/^==[^=]/m)
  return next === -1 ? rest : rest.slice(0, next)
}

/* drop a leading "| style=… | value" so the visible cell text remains */
function cellBody(cell) {
  const parts = cell.split('|')
  if (parts.length > 1 && /=/.test(parts.slice(0, -1).join('|'))) return parts[parts.length - 1]
  return cell
}

function plain(cell) {
  return cellBody(cell)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<br\s*\/?>/gi, '')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, '$1')
    .replace(/'''|''/g, '')
    .replace(/&nbsp;|&#\d+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function monthNum(cell) {
  if (cell.includes('[[')) return 0
  const t = plain(cell).toLowerCase().replace(/[^a-z]/g, '')
  const i = MONTHS.indexOf(t)
  return i + 1
}

function headingMonth(line) {
  const name = line.replace(/=/g, ' ').trim().toLowerCase().split(/[–—-]/)[0].trim()
  return MONTHS.indexOf(name) + 1
}

/* "April 5" and "April<br>5" show up as the date cell on newer album lists */
function dateParts(cell) {
  if (cell.includes('[[')) return null
  const t = cellBody(cell)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/'''|''/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  let m = t.match(/^([A-Za-z]+)\s+(\d{1,2})(?:,\s*\d{4})?$/)
  if (!m) m = t.match(/^(\d{1,2})\s+([A-Za-z]+)$/)
  if (!m) return null
  const monthFirst = Number.isNaN(Number(m[1]))
  const month = MONTHS.indexOf((monthFirst ? m[1] : m[2]).toLowerCase()) + 1
  const day = Number(monthFirst ? m[2] : m[1])
  return month && day >= 1 && day <= 31 ? { month, day } : null
}

function dayNum(cell) {
  if (cell.includes('[[')) return 0
  const t = plain(cell)
  if (!/^\d{1,2}$/.test(t)) return 0
  const n = Number(t)
  return n >= 1 && n <= 31 ? n : 0
}

function cleanName(s) {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/\s*\([^)]*(?:film|album|EP|soundtrack|mixtape|band|singer|rapper|group|duo|artist)[^)]*\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function titleOf(cell) {
  if (!cell) return null
  const m = cell.match(/\[\[([^|\]#]+?)(?:\|([^\]]+))?\]\]/)
  if (m) {
    const label = cleanName(m[2] || m[1])
    if (label) return { page: m[1].trim(), label }
  }
  const italic = cell.match(/''([^'[\]]+)''/)
  if (italic) {
    const label = cleanName(italic[1])
    if (label) return { page: '', label }
  }
  return null
}

function nameOf(cell) {
  if (!cell) return ''
  return titleOf(cell)?.label || plain(cell).replace(/^[-–—]$/, '')
}

/* every dated row in a wikipedia release table, so any calendar day can find a match */
function collectAll(text) {
  const out = []
  let m = 0, d = 0, buf = []
  const flush = () => {
    if (!buf.length) return
    const cells = buf.flatMap((line) => line.replace(/^\s*[|!]/, '').split('||'))
    buf = []
    if (!cells.length) return
    let i = 0
    const dated = dateParts(cells[0])
    if (dated) { m = dated.month; d = dated.day; i = 1 }
    else {
      const mm = monthNum(cells[0])
      if (mm) { m = mm; i = 1 }
      if (cells[i] && dayNum(cells[i])) { d = dayNum(cells[i]); i += 1 }
    }
    if (!m || !d) return
    const a = cells[i] || ''
    const b = cells[i + 1] || ''
    const workSecond = !/''/.test(a) && /''/.test(b)
    const title = titleOf(workSecond ? b : a)
    if (!title) return
    out.push({
      month: m, day: d, ...title,
      person: nameOf(workSecond ? a : b),
      notes: plain(cells[i + 2] || ''),
    })
  }
  for (const line of text.split('\n')) {
    if (/^==/.test(line)) { flush(); m = headingMonth(line); d = 0; continue }
    if (/^\{\|/.test(line) || /^\|\}/.test(line.trim())) { flush(); d = 0; continue }
    if (/^\|-/.test(line)) { flush(); continue }
    if (/^\s*[|!]/.test(line)) buf.push(line)
  }
  flush()
  return out
}

/* exact day first; otherwise the nearest release within a few days, preferring one already out */
function closest(items, month, day, year) {
  const target = Date.UTC(year, month - 1, day)
  let best = null
  const pool = []
  for (const item of items) {
    const delta = Math.round((Date.UTC(year, item.month - 1, item.day) - target) / 86400000)
    const abs = Math.abs(delta)
    if (abs > NEAR) continue
    if (!best || abs < best.abs || (abs === best.abs && delta < best.delta)) {
      best = { abs, delta }
      pool.length = 0
      pool.push(item)
    } else if (delta === best.delta) pool.push(item)
  }
  return { pool, delta: best ? best.delta : 0 }
}

function filmLine(item, delta) {
  if (!delta) return `${item.label}.`
  if (delta === -1) return `${item.label} opened the day before.`
  if (delta === 1) return `${item.label} opened the next day.`
  return `${item.label} opened ${MONTH_LABEL[item.month - 1]} ${item.day}.`
}

function musicLine(item, delta) {
  const who = item.person ? `${item.label} by ${item.person}` : item.label
  if (!delta) return `${who}.`
  if (delta === -1) return `${who}, out the day before.`
  if (delta === 1) return `${who}, out the next day.`
  return `${who}, out ${MONTH_LABEL[item.month - 1]} ${item.day}.`
}

async function popular(items) {
  const pages = [...new Set(items.map((i) => i.page).filter(Boolean))].slice(0, 40)
  if (pages.length < 2) return items[0]
  try {
    const url = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({
      action: 'query', prop: 'pageviews', pvipdays: '20', redirects: '1',
      titles: pages.join('|'), format: 'json', origin: '*',
    })
    const j = await getJSON(url, HEAD)
    const scores = {}
    for (const p of Object.values(j.query?.pages || {})) {
      const n = Object.values(p.pageviews || {}).reduce((a, b) => a + (b || 0), 0)
      scores[(p.title || '').toLowerCase()] = n
    }
    for (const r of j.query?.redirects || []) {
      const n = scores[(r.to || '').toLowerCase()] || 0
      if (n) scores[(r.from || '').toLowerCase()] = n
    }
    return items.slice().sort((a, b) => (scores[(b.page || '').toLowerCase()] || 0) - (scores[(a.page || '').toLowerCase()] || 0))[0]
  } catch {
    return items[0]
  }
}

function asPlace(where) {
  if (!where || where.length > 40 || /[.!?]/.test(where)) return ''
  if (!/^[A-Za-z][A-Za-z .,'-]*$/.test(where)) return ''
  return where.replace(/ and dependencies/i, '').trim()
}

function holidayLine(list) {
  const rows = (list || []).map((h) => (h.text || '').replace(/\s+/g, ' ').trim()).filter(Boolean)
  const parsed = rows
    .filter((t) => !/feast day|liturgics|related observances/i.test(t))
    .map((raw) => ({
      name: raw.split('(')[0].split('.')[0].trim(),
      where: ((raw.match(/\(([^)]+)\)/) || [])[1] || '').trim(),
    }))
    .filter((h) => h.name)
  const broad = parsed.filter((h) => !/, United States$/i.test(h.where))
  const pool = broad.length ? broad : parsed
  const pick = pool.find((h) => /day$/i.test(h.name)) || pool[0]
  if (pick) {
    const place = asPlace(pick.where)
    if (!place || /church|orthodox/i.test(place)) return `${pick.name}.`
    const article = /^(United|African|European|Soviet)/.test(place) ? 'the ' : ''
    return `${pick.name}, in ${article}${place}.`
  }
  const feast = rows.find((t) => /feast day/i.test(t))
  if (feast) {
    const name = feast.split(':').pop().split('(')[0].replace(/\s+/g, ' ').trim()
    if (name) return `feast of ${name}.`
  }
  return 'nothing circled. an ordinary day.'
}

const hasDayGrid = (text) => /<br\s*\/?>/i.test(text) && /\|\s*\d{1,2}\s*$/m.test(text)

const side = (notes) => /\b(live album|live|compilation|remix|reissue|box set|demo|mixtape|EP)\b/i.test(notes)

async function wikiDay(y, m, d, onPart) {
  const near = (a) => a.slice().sort((p, q) => Math.abs(p.year - y) - Math.abs(q.year - y))
  try {
    const j = await getJSON(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${pad(m)}/${pad(d)}`, HEAD)
    const events = (j.events || []).filter((x) => x.year && x.text)
    const otherYear = events.filter((x) => x.year !== y)
    const e = near(otherYear.length ? otherYear : events)[0]
    onPart('ev', e ? `${e.text.replace(/\s+/g, ' ').trim()} (${e.year})` : 'a quiet day in the archive.')
    const b = near((j.births || []).filter((x) => x.year && x.text))[0]
    onPart('bn', b ? `${cut(b.text, 90)}, born ${b.year} on your day.` : 'nobody famous. just you.')
    onPart('hd', holidayLine(j.holidays))
  } catch {
    onPart('ev', QUIET); onPart('bn', QUIET); onPart('hd', QUIET)
  }
}

async function filmDay(y, m, d, onPart) {
  try {
    const text = await wikitext(`List of American films of ${y}`)
    const items = collectAll(text)
    if (!items.length) return onPart('mv', hasDayGrid(text) ? 'the theaters were quiet.' : 'no dated release in the archive.')
    const { pool, delta } = closest(items, m, d, y)
    if (!pool.length) return onPart('mv', 'the theaters were quiet.')
    onPart('mv', filmLine(await popular(pool), delta))
  } catch {
    onPart('mv', QUIET)
  }
}

async function albumSource(year) {
  const host = await wikitext(`${year} in music`)
  const sec = section(host, 'Albums released')
  const link = (sec.match(/\{\{(?:main article|main|see also)\|([^}|]+)/i) || [])[1]
  if (link && sec.replace(/\{\{[\s\S]*?\}\}/g, '').trim().length < 80) {
    try { return await wikitext(link.split('|')[0].trim()) } catch { /* the section itself */ }
  }
  return sec
}

async function musicDay(y, m, d, onPart) {
  try {
    const text = await albumSource(y)
    const items = collectAll(text)
    const studio = items.filter((i) => !side(i.notes))
    const { pool, delta } = closest(studio.length ? studio : items, m, d, y)
    if (!pool.length) return onPart('mu', 'no record came out that day.')
    onPart('mu', musicLine(await popular(pool), delta))
  } catch {
    onPart('mu', QUIET)
  }
}

async function chartDay(y, m, d, onPart) {
  try {
    const dates = await getJSON(HOT + 'valid_dates.json')
    const iso = `${y}-${pad(m)}-${pad(d)}`
    let best = null
    for (const x of dates) if (x <= iso && (!best || x > best)) best = x
    if (!best) return onPart('sg', 'the charts hadn’t started yet.')
    const c = await getJSON(`${HOT}date/${best}.json`)
    const top = (c.data || c)[0]
    onPart('sg', `${top.song} by ${top.artist}. number one that week.`)
  } catch {
    onPart('sg', 'couldn’t find the song for this one.')
  }
}

export async function loadDay(y, m, d, onPart) {
  await Promise.all([
    wikiDay(y, m, d, onPart),
    filmDay(y, m, d, onPart),
    musicDay(y, m, d, onPart),
    chartDay(y, m, d, onPart),
  ])
}
