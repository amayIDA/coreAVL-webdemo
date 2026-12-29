import type { Controls } from './arena'

type Shot = 'entrance' | 'kinetic' | 'console' | 'finale'
export const showSeconds = (16 + 192) / 24
const smooth = (x: number) => {
  const u = Math.min(1, Math.max(0, x))
  return u * u * (3 - 2 * u)
}

// Decode only the visible shot. Native inline video keeps the decoder off the
// WebGL upload path. Scroll drives the blend, never repeated video seeks.
export function createCinema(host: HTMLDivElement, c: Controls) {
  const portrait = matchMedia('(max-aspect-ratio: 4/5)')
  const videos = new Map<Shot, HTMLVideoElement>()
  let current: HTMLVideoElement | undefined
  let opacity = 0
  let pan = 0
  let blocked = false
  let lastRate = 1

  function prepare(name: Shot) {
    const existing = videos.get(name)
    if (existing) return existing
    const video = document.createElement('video')
    video.muted = video.defaultMuted = true
    video.playsInline = true
    video.disablePictureInPicture = true
    video.loop = name === 'kinetic'
    video.preload = 'auto'
    video.dataset.shot = name
    video.src = '/cinema/' + name + (portrait.matches ? '-portrait' : '') + '.mp4'
    host.append(video)
    videos.set(name, video)
    return video
  }
  function select(video?: HTMLVideoElement) {
    if (video === current) return
    if (current) {
      current.pause()
      current.style.opacity = '0'
      if (current.readyState >= 1 && current.currentTime > 0) current.currentTime = 0
    }
    current = video
    lastRate = 1
    opacity = 0
    blocked = false
    if (current) current.playbackRate = 1
  }
  function reset() {
    select()
    videos.forEach(video => {
      video.removeAttribute('src')
      video.load()
      video.remove()
    })
    videos.clear()
  }
  prepare('entrance')
  portrait.addEventListener('change', reset)
  const suspend = () => { if (document.hidden) current?.pause() }
  document.addEventListener('visibilitychange', suspend)

  function update(dt: number) {
    if (!c.visible) {
      select()
      return false
    }
    if (document.hidden || c.paused) {
      current?.pause()
      return false
    }
    const t = c.time
    if (t > 8 && t < 20) prepare('kinetic')
    if (t > 33 && !c.show) prepare('console')
    if (t > 36) prepare('finale')
    let name: Shot | undefined
    let blend = 1
    if (c.show) name = 'finale'
    else if (t < 5.65) {
      name = 'entrance'
      blend = 1 - smooth((t - 3.25) / 2.4)
    } else if (t > 13 && t < 20.5) {
      name = 'kinetic'
      blend = smooth((t - 13) / 1.35) * smooth((20.5 - t) / 1.65)
    } else if (t > 38.4) {
      name = 'console'
      blend = smooth((t - 38.4) / 1.6)
    }
    const video = name && prepare(name)
    select(video)
    if (!video || video.error || blocked) {
      if (video) video.style.opacity = '0'
      return false
    }
    if (!c.reduced && video.paused && !video.ended) {
      video.play().catch(error => {
        if (current === video && error.name !== 'AbortError') blocked = true
      })
    }
    if (video.readyState < 2 || video.seeking) {
      video.style.opacity = '0'
      return false
    }
    if (c.reduced && name === 'finale' && video.currentTime < 1) {
      video.currentTime = 3.5
      return false
    }
    // The finale starts on the very next Blender frame after the console.
    // Cut directly to it so the old WebGL desk never flashes through the button press.
    opacity = c.reduced || c.show || t === 0 ? blend : Math.min(blend, opacity + dt * 5)
    video.style.opacity = String(opacity)
    if (!c.reduced && name === 'entrance') {
      video.style.transform = 'scale(' + (1 + .14 * smooth(t / 5.65)) + ')'
    } else if (!c.reduced && name === 'kinetic') {
      pan += (c.x - pan) * (1 - Math.exp(-dt * 7))
      video.style.transform = 'translate3d(' + (-pan * 5.8) + '%,0,0) scale(1.13)'
      const rate = Math.round((1 + pan * .55) * 10) / 10
      if (rate !== lastRate) video.playbackRate = lastRate = rate
    }
    return opacity >= 1
  }
  return {
    update,
    dispose() {
      portrait.removeEventListener('change', reset)
      document.removeEventListener('visibilitychange', suspend)
      reset()
    },
  }
}
