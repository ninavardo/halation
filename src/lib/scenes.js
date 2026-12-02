import { clamp, lerp, ease } from './sky.js'

/* scroll-driven frames. R = element refs, p = scene progress 0..1 */
export function renderRewind(R, p, by) {
  const p1 = clamp(p / 0.26)
  R.yn.textContent = Math.round(lerp(new Date().getFullYear(), by, ease(p1)))
  R.yr.style.opacity = 1 - clamp((p - 0.26) / 0.08)
  const off = -p * 2600 + 'px'
  R.sl.style.backgroundPositionY = off; R.sr.style.backgroundPositionY = off
  const e = ease(clamp((p - 0.28) / 0.32))
  R.fr.style.opacity = clamp((p - 0.27) / 0.05) * (1 - clamp((p - 0.64) / 0.07))
  R.cv.style.filter = `brightness(${lerp(0.07, 1, e)}) blur(${lerp(22, 0, e)}px) sepia(${lerp(1, 0.3, e)}) saturate(${lerp(0.2, 1.15, e)}) contrast(${lerp(1.8, 1.05, e)})`
  R.pr.style.transform = `scale(${1 - clamp((p - 0.64) / 0.07) * 0.2})`
  R.cap.style.opacity = clamp((p - 0.55) / 0.07)
  const p3 = ease(clamp((p - 0.66) / 0.32)), sw = R.strip.scrollWidth
  R.strip.style.transform = `translate(${lerp(innerWidth * 1.05, -(sw - innerWidth * 0.9), p3)}px,-50%)`
}

export function renderNumbers(R, p, vals) {
  for (let i = 0; i < 3; i++) {
    const seg = p * 3 - i, n = Math.round(ease(clamp(seg / 0.7)) * vals[i]), s = R['st' + i]
    s.firstChild.textContent = n.toLocaleString('en')
    s.style.opacity = clamp(seg / 0.2) * (i < 2 ? 1 - clamp((seg - 0.8) / 0.2) : 1)
  }
}

export function renderSky(R, p, moonTx) {
  R.sh.style.transform = `translateX(${lerp(0, moonTx, ease(clamp(p / 0.7)))}%)`
  R.stars.style.opacity = clamp(p / 0.4)
  R.bigmoon.style.transform = `scale(${lerp(0.85, 1, ease(p))})`
  R.sky.style.opacity = clamp((p - 0.55) / 0.2)
}
