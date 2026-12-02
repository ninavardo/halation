import { useEffect, useRef, useState } from 'react'
import { clamp, paintScene, drawStars, skyFor, signFact } from './lib/sky.js'
import { renderRewind, renderNumbers, renderSky } from './lib/scenes.js'
import { loadDay } from './lib/data.js'

const RM = matchMedia('(prefers-reduced-motion:reduce)').matches
const localISO = (date = new Date()) => {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}
const LOADING = 'looking through the archive…'
const blankFacts = () => ({ ev: LOADING, hd: LOADING, mv: LOADING, mu: LOADING, sg: LOADING, bn: LOADING })
const STAT_LABELS = ['days you’ve been around.', 'full moons you’ve lived through.', 'times round the sun.']

function Cell({ label, small, long, children }) {
  const kind = long ? 'long' : small ? 'sm' : undefined
  return (
    <div className="cell"><div><b>{label}</b><span className={kind}>{children}</span></div></div>
  )
}

export default function App() {
  const [input, setInput] = useState('1998-07-14')
  const [birth, setBirth] = useState(null)
  const [skyText, setSkyText] = useState('')
  const [facts, setFacts] = useState(blankFacts)
  const info = useRef({})
  const prog = useRef({ a: 0, b: 0, c: 0 })
  const vf = useRef(null)
  const scene = useRef(null)
  const sl = useRef(null)
  const sr = useRef(null)
  const yr = useRef(null)
  const yn = useRef(null)
  const fr = useRef(null)
  const pr = useRef(null)
  const cv = useRef(null)
  const cap = useRef(null)
  const strip = useRef(null)
  const st0 = useRef(null)
  const st1 = useRef(null)
  const st2 = useRef(null)
  const scene2 = useRef(null)
  const scene3 = useRef(null)
  const stars = useRef(null)
  const bigmoon = useRef(null)
  const sh = useRef(null)
  const skyEl = useRef(null)
  const stats = [st0, st1, st2]

  /* viewfinder + scroll loop: updates styles directly, never React state */
  useEffect(() => {
    let raf, mx = innerWidth / 2, my = innerHeight / 2, vx = mx, vy = my
    const move = (e) => { mx = e.clientX; my = e.clientY; if (vf.current) vf.current.style.opacity = 1 }
    const leave = () => { if (vf.current) vf.current.style.opacity = 0 }
    addEventListener('mousemove', move); document.addEventListener('mouseleave', leave)
    const pg = (s) => clamp((scrollY - s.offsetTop) / (s.offsetHeight - innerHeight))
    const tick = () => {
      const I = info.current, k = RM ? 1 : 0.09, P = prog.current
      if (I.by && scene.current && scene2.current && scene3.current) {
        P.a += (pg(scene.current) - P.a) * k; P.b += (pg(scene2.current) - P.b) * k; P.c += (pg(scene3.current) - P.c) * k
        renderRewind({
          yn: yn.current, yr: yr.current, sl: sl.current, sr: sr.current,
          fr: fr.current, cv: cv.current, pr: pr.current, cap: cap.current, strip: strip.current,
        }, P.a, I.by)
        renderNumbers({ st0: st0.current, st1: st1.current, st2: st2.current }, P.b, I.vals)
        renderSky({ sh: sh.current, stars: stars.current, bigmoon: bigmoon.current, sky: skyEl.current }, P.c, I.moonTx)
      }
      if (vf.current) {
        vx += (mx - vx) * (RM ? 1 : 0.14); vy += (my - vy) * (RM ? 1 : 0.14)
        vf.current.style.transform = `translate(${vx}px,${vy}px)`
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => { cancelAnimationFrame(raf); removeEventListener('mousemove', move); document.removeEventListener('mouseleave', leave) }
  }, [])

  /* a new day: paint, compute, fetch, scroll */
  useEffect(() => {
    if (!birth) return
    const { y, m, d, moonTx, vals } = birth, seed = y * 10000 + m * 100 + d
    info.current = { by: y, moonTx, vals }
    prog.current = { a: 0, b: 0, c: 0 }
    paintScene(cv.current, seed); drawStars(stars.current, seed + 7)
    let dead = false
    loadDay(y, m, d, (k, t) => { if (!dead) setFacts((f) => ({ ...f, [k]: t })) })
    scrollTo({ top: scene.current.offsetTop, behavior: RM ? 'auto' : 'smooth' })
    return () => { dead = true }
  }, [birth])

  const today = localISO()

  const submit = (e) => {
    e.preventDefault()
    const [y, m, d] = input.split('-').map(Number)
    if (!(y && m && d) || input > today) return
    const sky = skyFor(y, m, d)
    setSkyText(sky.text)
    setFacts(blankFacts())
    setBirth({ y, m, d, moonTx: sky.moonTx, vals: sky.vals, sign: sky.sign })
  }

  const weekday = birth ? new Date(birth.y, birth.m - 1, birth.d).toLocaleDateString('en', { weekday: 'long' }).toLowerCase() : ''

  return (
    <>
      <div className="grain" /><div className="vig" />
      <div id="vf" ref={vf}><i /><i /><i /><i /></div>

      <section className="hero">
        <div className="mark">halation</div>
        <h1>pick a day.</h1>
        <p>any day. yours, probably.</p>
        <form className="pick" onSubmit={submit}>
          <input
            type="date"
            value={input}
            onChange={(e) => {
              const next = e.target.value
              if (next && next > today) { e.target.value = input; return }
              setInput(next)
            }}
            min="1900-01-01"
            max={today}
            aria-label="Your birthday"
            required
          />
          <button type="submit">develop it</button>
        </form>
      </section>

      {birth && (
        <>
          <section id="scene" className="on" ref={scene} aria-label="Your day, developing">
            <div className="stage">
              <div className="spr l" ref={sl} /><div className="spr r" ref={sr} />
              <div id="yr" ref={yr}><span ref={yn}>{new Date().getFullYear()}</span><small>rewinding</small></div>
              <div id="fr" ref={fr}>
                <div className="print" ref={pr}>
                  <canvas ref={cv} width="480" height="600" />
                  <div className="stamp">{`’${String(birth.y).slice(2)} ${birth.m} ${birth.d}`}</div>
                  <div className="cap" ref={cap}>you were born on a {weekday}.</div>
                </div>
              </div>
              <div id="strip" ref={strip}>
                <Cell label="that day" long>{facts.ev}</Cell>
                <Cell label="on the calendar">{facts.hd}</Cell>
                <Cell label="at the movies">{facts.mv}</Cell>
                <Cell label="out that day">{facts.mu}</Cell>
                <Cell label="on the radio">{facts.sg}</Cell>
                <Cell label="born the same day" small>{facts.bn}</Cell>
              </div>
            </div>
          </section>

          <section id="scene2" className="on" ref={scene2} aria-label="By the numbers">
            <div className="stage">
              {STAT_LABELS.map((t, i) => (
                <div className="stat" key={i} ref={stats[i]}><b>0</b><span>{t}</span></div>
              ))}
            </div>
          </section>

          <section id="scene3" className="on" ref={scene3} aria-label="The sky that night">
            <div className="stage">
              <canvas id="stars" ref={stars} />
              <div className="bigmoon" ref={bigmoon}><em className="moon" id="bm"><i ref={sh} /></em></div>
              <p className="skyline" ref={skyEl}>{skyText}</p>
            </div>
          </section>

          <section className="swap">
            <p className="fact">
              <b>{birth.sign}</b>
              {signFact(birth.sign, birth.y * 10000 + birth.m * 100 + birth.d)}
            </p>
            <div className="wrap">
              <p className="note">you were exposed once. you’ve been developing ever since.</p>
              <button onClick={() => scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' })}>develop another</button>
            </div>
          </section>
          <footer>created by Nina<br />© 2026 all rights reserved</footer>
        </>
      )}
    </>
  )
}
