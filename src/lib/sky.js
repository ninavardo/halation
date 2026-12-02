export const clamp = (v) => Math.max(0, Math.min(1, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

export function rng(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* a night-city frame, different for every date */
export function paintScene(cv, seed) {
  const r = rng(seed), c = cv.getContext('2d'), W = 480, H = 600
  const pals = [['#2a1530', '#c9603a', '#f2b66d'], ['#0e2230', '#2f6f7a', '#e8c27a'], ['#2b1218', '#a8402f', '#f0a560'], ['#1a1a2e', '#5b4b8a', '#f2a38a']]
  const p = pals[Math.floor(r() * pals.length)], g = c.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, p[0]); g.addColorStop(0.55, p[1]); g.addColorStop(1, p[2])
  c.fillStyle = g; c.fillRect(0, 0, W, H)
  const sx = W * (0.25 + r() * 0.5), sy = H * (0.42 + r() * 0.12), rg = c.createRadialGradient(sx, sy, 0, sx, sy, 210)
  rg.addColorStop(0, 'rgba(255,232,185,.95)'); rg.addColorStop(0.25, 'rgba(255,190,120,.45)'); rg.addColorStop(1, 'rgba(255,160,90,0)')
  c.fillStyle = rg; c.fillRect(0, 0, W, H)
  ;['rgba(40,22,30,.55)', 'rgba(24,13,20,.8)', 'rgba(10,6,9,1)'].forEach((col, i) => {
    let x = -10; const base = H * (0.62 + i * 0.1)
    while (x < W) {
      const w = 24 + r() * (46 - i * 8), h = 40 + r() * (150 - i * 30)
      c.fillStyle = col; c.fillRect(x, base - h, w, H)
      if (i > 0) for (let wy = base - h + 10; wy < base - 6; wy += 14) for (let wx = x + 5; wx < x + w - 6; wx += 10) if (r() < 0.18) { c.fillStyle = `rgba(255,200,120,${0.3 + r() * 0.6})`; c.fillRect(wx, wy, 4, 6) }
      x += w + r() * 6
    }
  })
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 14; i++) {
    const x = r() * W, y = H * (0.7 + r() * 0.28), rad = 8 + r() * 26, b = c.createRadialGradient(x, y, 0, x, y, rad)
    b.addColorStop(0, 'rgba(255,190,110,.35)'); b.addColorStop(1, 'rgba(255,190,110,0)')
    c.fillStyle = b; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill()
  }
  c.globalCompositeOperation = 'source-over'
}

export function drawStars(cv, seed) {
  const r = rng(seed), c = cv.getContext('2d')
  cv.width = innerWidth; cv.height = innerHeight
  for (let i = 0; i < 150; i++) {
    c.fillStyle = `rgba(255,236,200,${0.25 + r() * 0.7})`
    c.beginPath(); c.arc(r() * cv.width, r() * cv.height, 0.4 + r() * 1.4, 0, 7); c.fill()
  }
}

/* everything about the sky and the numbers is computed from the date alone */
export function skyFor(y, m, d) {
  const jd = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5
  const f = ((((jd - 2451550.1) / 29.530588853) % 1) + 1) % 1
  const names = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent']
  const lit = Math.round(((1 - Math.cos(2 * Math.PI * f)) / 2) * 100)
  const signs = ['capricorn', 'aquarius', 'pisces', 'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius']
  const cut = [20, 19, 20, 20, 21, 21, 22, 23, 23, 23, 22, 22]
  const z = d < cut[m - 1] ? signs[m - 1] : signs[m % 12]
  const days = Math.floor((Date.now() - Date.UTC(y, m - 1, d)) / 864e5)
  return {
    text: `${names[Math.round(f * 8) % 8]} over the city, ${lit}% lit. the sun stood in ${z}.`,
    sign: z,
    moonTx: (f < 0.5 ? -f * 2 : (1 - f) * 2) * 100,
    vals: [days, Math.floor(days / 29.530588853), Math.floor(days / 365.2422)],
  }
}

const SIGN_FACTS = {
  aries: [
    'you start the scene before anyone has called action.',
    'a closed door is just a line you haven’t answered yet.',
    'you would rather be early and wrong than late and careful.',
  ],
  taurus: [
    'you keep what you love until it becomes part of the room.',
    'you trust what you can hold, and you hold it gently.',
    'slow is not stuck. slow is how you make it last.',
  ],
  gemini: [
    'you tell the same story twice and it comes out new.',
    'one mind is a crowd, and you like the company.',
    'you change the subject and somehow finish both.',
  ],
  cancer: [
    'you remember the weather of other people’s childhoods.',
    'home is a person you can find in a dark room.',
    'you keep the soft things where you can reach them.',
  ],
  leo: [
    'you walk in and the light finds you anyway.',
    'you were born already a little bit on stage.',
    'warmth is your whole argument, and it works.',
  ],
  virgo: [
    'you notice the one frame that is a hair out of focus.',
    'care is how you say I love you without announcing it.',
    'you fix the small thing and the whole picture settles.',
  ],
  libra: [
    'you can hear when a room is unfair.',
    'you want the beautiful choice and the kind one to be the same.',
    'you hold the door until both sides have come through.',
  ],
  scorpio: [
    'you keep the good secrets longer than the bad ones.',
    'you look once and you already know the ending.',
    'loyalty, with you, is not a mood. it is a place.',
  ],
  sagittarius: [
    'you leave while the evening is still good, on purpose.',
    'the map is a suggestion. the road is the point.',
    'you laugh first and understand on the way.',
  ],
  capricorn: [
    'you build the staircase and then pretend you found it.',
    'you play the long game and you don’t look tired.',
    'quiet work is still work, and you know the difference.',
  ],
  aquarius: [
    'you belong to the future and visit the present.',
    'you love people best as a whole strange species.',
    'the odd idea is usually the one you meant.',
  ],
  pisces: [
    'you cry at the right part, even with your eyes open.',
    'you feel the scene a second before it happens.',
    'dreams, with you, count as research.',
  ],
}

/* same date, same line. another day, another line, even under one sign. */
export function signFact(sign, seed) {
  const list = SIGN_FACTS[sign] || SIGN_FACTS.aries
  const n = Math.abs(seed | 0) % list.length
  return list[n]
}
