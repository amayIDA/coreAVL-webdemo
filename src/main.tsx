import { Ink, useInk } from './Ink'
import '@fontsource-variable/space-grotesk'
import { TileWaves } from './TileWaves'
import React, { useState, useLayoutEffect, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Ribbons } from './Ribbons'
import { enable, silence } from './audio'
import type { Controls } from './arena'
import '@fontsource-variable/manrope'
import './style.css'
import './ink.css'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })
history.scrollRestoration = 'manual'
const chapters = [
  [0, 'The entrance', 'Scroll to power up the arena'],
  [8, 'Lighting', 'Scroll through the moving beams'],
  [11, 'Audio', 'Turn sound on to feel the bass'],
  [16, 'Kinetic motion', 'Move sideways to shift the wave'],
  [23, 'Mechatronics', 'Drag sideways to move the arms'],
  [29, 'LED towers', 'Drag sideways to rotate the towers'],
  [35, 'Immersive space', 'Move across the floor to guide the particles'],
  [41, 'Show control', 'Tap the red button to start the show'],
  [49, 'Live show', ''],
  [55, 'Beyond the stage', ''],
] as const
const code = (i: number) => String(i + 1).padStart(2, '0')
function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg
      className={down ? 'down' : ''}
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden
    >
      <path d="M3 12h17M13 5l7 7-7 7" />
    </svg>
  )
}
function Play() {
  return (
    <svg width="17" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden>
      <path d="M4 2 16 9 4 16Z" />
    </svg>
  )
}
function Wave() {
  return (
    <span className="wave" aria-hidden>
      {[6, 13, 20, 10, 16, 8, 4].map((h, i) => (
        <i key={i} style={{ height: h, animationDelay: -i * 0.19 + 's' }} />
      ))}
    </span>
  )
}
type Mode = 'choice' | 'loading' | 'tour' | 'show' | 'outro' | 'end' | 'fallback'
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const c: Controls = {
  time: 0,
  buttonX: 0.5,
  buttonY: 0.5,
  power: 0,
  paused: false,
  show: false,
  visible: false,
  x: 0,
  y: 0,
  drag: 0,
  reduced,
}
function ChapterTitle({ name }: { name: string }) {
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if (reduced) return
    const el = title.current!
    const box = el.getBoundingClientRect()
    const x = innerWidth / 2 - box.left - box.width / 2
    const y = innerHeight / 2 - box.top - box.height / 2
    const scale = Math.min(1.55, innerWidth * 0.82 / box.width)
    const center = `translate(${x}px, ${y}px) scale(${scale})`
    const motion = el.animate([
      { transform: center, clipPath: 'inset(0 50%)', opacity: 0, easing: 'ease-out' },
      { transform: center, clipPath: 'inset(-50% -15%)', opacity: 1, offset: 0.28 },
      { transform: center, offset: 0.54, easing: 'cubic-bezier(.65,0,.18,1)' },
      { transform: 'none', clipPath: 'inset(-50% -15%)', opacity: 1 },
    ], 1450)
    return () => motion.cancel()
  }, [name])
  return <h2 ref={title}><Ink>{name}</Ink></h2>
}

function App() {
  useInk(reduced)
  const canvas = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('choice')
  const [load, setLoad] = useState(0)
  const [idx, setIdx] = useState(0)
  const [sound, setSound] = useState(false)
  const [overlay, setOverlay] = useState<'menu' | 'film' | null>(null)
  const [error, setError] = useState('')
  const [caption, setCaption] = useState(0)
  const [filmError, setFilmError] = useState(false)
  const [control, setControl] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const desired = useRef(0)
  const savedSound = useRef(false)
  const chosen = mode !== 'choice'
  const opening = !chosen || mode === 'loading'
  const prepared = useRef(false)
  const audioReady = useRef<Promise<void>>(Promise.resolve())
  const initialize = chosen || prepared.current
  function choose(withSound: boolean) {
    audioReady.current = soundSwitch(withSound)
    if (prepared.current) {
      start()
      return
    }
    setMode('loading')
  }
  const playing = mode === 'show' || mode === 'outro' || mode === 'end'
  const active = mode === 'tour' || playing
  const home = () => {
    gsap.killTweensOf(c)
    silence()
    c.visible = false
    c.time = c.power = c.drag = 0
    c.show = false
    window.scrollTo(0, 0)
    if (mode !== 'fallback') setMode('choice')
    desired.current = 0
    soundSwitch(false)
    setIdx(0)
    setCaption(0)
    setControl(false)
    close()
  }
  function soundSwitch(value: boolean) {
    setSound(value)
    setError('')
    return enable(value).catch(() => {
      setSound(false)
      setError('Sound unavailable. Tap to retry.')
    })
  }
  function close() {
    if (overlay === 'film' && savedSound.current) {
      soundSwitch(true)
      savedSound.current = false
    }
    setOverlay(null)
  }
  function film() {
    savedSound.current = sound
    if (sound) soundSwitch(false)
    setFilmError(false)
    setOverlay('film')
  }
  function start(i = 0) {
    close()
    desired.current = Math.min(i, 7)
    if (mode === 'fallback') return
    if (mode !== 'tour') gsap.killTweensOf(c)
    c.show = false
    setCaption(0)
    if (playing) {
      silence()
      c.power = 0
      c.time = 0
      c.drag = 0
      setControl(false)
      setIdx(desired.current)
    }
    if (mode !== 'tour') setIdx(desired.current)
    if (mode === 'tour') {
      requestAnimationFrame(() => jump(i))
      return
    }
    c.visible = true
    setMode('tour')
  }
  function jump(i: number) {
    if (i === 0 && window.scrollY === 0) {
      setIdx(0)
      c.time = 0
    }
    const chapter = Math.max(0, Math.min(i, 7))
    const end = document.documentElement.scrollHeight - innerHeight
    window.scrollTo({
      top: (end * chapters[chapter][0]) / 41,
      behavior: reduced ? 'instant' : 'smooth',
    })
  }
  function activate() {
    if (!control || playing) return
    setMode('show')
    c.show = true
    c.power = 41
    gsap.killTweensOf(c)
    const tl = gsap.timeline()
    tl.to(c, {
      time: 55,
      duration: reduced ? 1 : 12,
      ease: 'none',
      onUpdate: () => setIdx(c.time >= 53 ? 9 : 8),
    })
      .call(() => {
        setMode('outro')
        setCaption(0)
      })
      .to({}, { duration: 2.6 })
      .call(() => setCaption(1))
      .to({}, { duration: 2.6 })
      .call(() => {
        setCaption(2)
        setMode('end')
      })
    timeline.current = tl
  }
  const timeline = useRef<gsap.core.Timeline | null>(null)
  useEffect(() => {
    if (!playing) {
      timeline.current?.kill()
      timeline.current = null
    }
    document.body.classList.toggle('tour', mode === 'tour')
    if (mode !== 'tour') return
    setIdx(desired.current)
    if (desired.current === 0) {
      c.time = 0
      c.power = 0
      c.drag = 0
      setControl(false)
    }
    // Reuse one eased camera tween throughout a swipe or trackpad gesture.
    const move = gsap.quickTo(c, 'time', {
      duration: .32,
      ease: 'power2.out',
      onComplete: () => {
        if (!c.show && c.visible) setControl(c.time > 40.8)
      },
    })
    let currentChapter = desired.current
    const anim = ScrollTrigger.create({
      trigger: wrap.current!,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (s) => {
        if (c.show) return
        const t = s.progress * 41
        c.power = Math.max(c.power, t)
        let i = 0
        for (let j = 1; j < 8; j++) if (t >= chapters[j][0] - (j === 7 ? 1.6 : 2.35)) i = j
        if (i !== currentChapter) {
          currentChapter = i
          setIdx(i)
        }
        if (reduced) {
          c.time = t
          setControl(t > 40.8)
        } else {
          if (t <= 40.8 && c.time > 40.8) setControl(false)
          move(t)
        }
      },
    })
    ScrollTrigger.refresh()
    window.scrollTo(
      0,
      ((document.documentElement.scrollHeight - innerHeight) * chapters[desired.current][0]) / 41,
    )
    ScrollTrigger.update()
    return () => {
      move.tween.kill()
      anim.kill()
      document.body.classList.remove('tour')
    }
  }, [mode])
  useEffect(() => {
    if (!initialize) return
    let disposed = false
    let cleanup: (() => void) | undefined
    let frame = 0
    let finish = 0
    let progress = 0
    // Ease bursts of download progress, never revealing more than has loaded.
    let shown = 0
    let last = performance.now()
    const update = (now: number) => {
      if (disposed) return
      const delta = Math.min(64, now - last)
      last = now
      shown = reduced ? progress : Math.min(progress, shown + delta / 1800)
      setLoad(shown)
      if (shown === 1) {
        finish = window.setTimeout(() => {
          prepared.current = true
          c.visible = true
          setMode('tour')
        }, reduced ? 0 : 420)
      } else if (shown < progress) frame = requestAnimationFrame(update)
    }
    const report = (value: number) => {
      progress = Math.max(progress, value)
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    async function init() {
      try {
        const { createVenue } = await import('./arena')
        report(0.04)
        if (disposed) return
        cleanup = await createVenue(canvas.current!, c, (value) => report(0.04 + value * 0.96))
        if (disposed) return cleanup()
        await audioReady.current
        if (!disposed) report(1)
      } catch (e) {
        console.error(e)
        cancelAnimationFrame(frame)
        if (!disposed) setMode('fallback')
      }
    }
    init()
    return () => {
      disposed = true
      clearTimeout(finish)
      cancelAnimationFrame(frame)
      cleanup?.()
    }
  }, [initialize])
  useEffect(() => {
    const d = dialog.current!
    c.paused = !!overlay
    if (overlay) {
      d.showModal()
      document.documentElement.classList.add('frozen')
      timeline.current?.pause()
    } else {
      d.close()
      document.documentElement.classList.remove('frozen')
      timeline.current?.resume()
    }
  }, [overlay])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !overlay &&
        mode === 'tour' &&
        (idx === 4 || idx === 5) &&
        ['ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault()
        c.drag = gsap.utils.clamp(-1.4, 1.4, c.drag + (e.key === 'ArrowRight' ? 0.18 : -0.18))
        return
      }
      if (overlay || opening) return
      if (e.key === 'Escape') {
        home()
        return
      }
      if (e.target instanceof HTMLButtonElement && ['Enter', ' '].includes(e.key)) return
      if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault()
        if (mode === 'tour' && !control) jump(idx + 1)
      }
      if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key) && mode === 'tour') {
        e.preventDefault()
        if (idx === 0 && window.scrollY === 0) home()
        else jump(idx - 1)
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
    }
  }, [mode, idx, overlay, control, sound])
  const pointer = useRef<{ x: number; drag: number } | null>(null)
  function point(e: React.PointerEvent) {
    const x = (e.clientX / innerWidth) * 2 - 1,
      y = (e.clientY / innerHeight) * 2 - 1
    c.x = x
    c.y = y
    if (pointer.current && (idx === 4 || idx === 5))
      c.drag = Math.max(
        -1.4,
        Math.min(1.4, pointer.current.drag + ((e.clientX - pointer.current.x) / innerWidth) * 3),
      )
  }
  return (
    <div
      ref={wrap}
      className={'page ' + mode}
      onPointerMove={point}
      onPointerDown={(e) => {
        if (e.target === canvas.current) canvas.current.setPointerCapture(e.pointerId)
        pointer.current = { x: e.clientX, drag: c.drag }
      }}
      onPointerUp={() => (pointer.current = null)}
      onPointerCancel={() => (pointer.current = null)}
    >
      <main>
        <canvas
          onClick={(e) => {
            if (!control) return
            const rect = e.currentTarget.getBoundingClientRect()
            const x = e.clientX - rect.left - rect.width * c.buttonX
            const y = e.clientY - rect.top - rect.height * c.buttonY
            const radius = Math.max(40, Math.min(rect.width, rect.height * 1.9) * 0.16)
            if (Math.hypot(x, y * 1.42) < radius) activate()
          }}
          ref={canvas}
          className={active ? 'visible' : ''}
          style={{ cursor: control ? 'pointer' : idx === 4 || idx === 5 ? 'grab' : 'auto' }}
          aria-label="Three-dimensional CORE AVL venue"
        />
        <svg width="0" height="0" aria-hidden>
          <filter id="stageLight" colorInterpolationFilters="sRGB">
            <feColorMatrix values="0 .25 .75 0 0  1 .16 -.16 0 0  .92 .04 .04 0 0  0 0 0 1 0" />
          </filter>
        </svg>
        <div className="shade" />
        {!opening && <header>
          <button className="brand" onClick={home} aria-label="CORE AVL home">
            <img src="/logo.svg" alt="CORE AVL" />
          </button>
          <nav>
            <button
              aria-label={sound ? 'Mute sound' : 'Enable sound'}
              className="sound"
              onClick={() => soundSwitch(!sound)}
              aria-pressed={sound}
            >
              <Wave />
              <Ink>{sound ? 'Sound on' : 'Sound off'}</Ink>
            </button>
            <span className="separator" />
            <button
              className="menuButton"
              onClick={() => setOverlay('menu')}
              aria-label="Open menu"
              aria-haspopup="dialog"
            >
              <Ink>Menu</Ink>
              <span className="burger">
                <i />
                <i />
              </span>
            </button>
          </nav>
        </header>}
        {error && !opening && (
          <div role="status" className="error">
            <Ink>{error}</Ink>
          </div>
        )}
        {opening && (
          <section className={chosen && load === 1 ? 'opening complete' : 'opening'} aria-label="Welcome to CORE AVL">
              {!chosen && <TileWaves reduced={reduced} />}
            <img src="/logo.svg" alt="CORE AVL" />
            {!chosen ? (
              <div className="soundChoice">
                <h2><Ink>Experience with sound?</Ink></h2>
                <div>
                  <button className="primary" onClick={() => choose(true)}>
                    <Wave /> <Ink>With sound</Ink>
                  </button>
                  <button className="silent" onClick={() => choose(false)}><Ink>Continue silently</Ink></button>
                </div>
              </div>
            ) : (
              <>
                <Ribbons reduced={reduced} progress={load} />
                <div className="loadStatus" role="progressbar" aria-label="Loading the venue"
                  aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(100 * load)}>
                  <Ink>Loading the venue</Ink> <span className="percent"><Ink>{Math.floor(100 * load) + '%'}</Ink></span>
                </div>
              </>
            )}
          </section>
        )}
        {mode === 'fallback' && (
          <section className="loadingBox">
            <h2><Ink>WebGL unavailable</Ink></h2>
            <p><Ink>Explore the venue in the filmed tour.</Ink></p>
            <button className="primary" onClick={film}>
              <Play /> <Ink>Watch fly-through</Ink>
            </button>
          </section>
        )}
        {mode === 'tour' && (
          <>
            <div className="rail" role="navigation" aria-label="Venue chapters">
              {chapters.slice(0, 8).map(([t, n], i) => (
                <button
                  key={t}
                  className={idx === i ? 'current' : ''}
                  aria-label={n}
                  aria-current={idx === i ? 'step' : undefined}
                  onClick={() => jump(i)}
                >
                  <i />
                </button>
              ))}
            </div>
            <section className={idx === 7 ? 'hud controlRoom' : 'hud'}>
              <div className="chapter" key={idx}>
                <div className="eyebrow">
                  <i /> <Ink>{code(idx) + ' / 08'}</Ink>
                </div>
                <ChapterTitle name={chapters[idx][1]} />
                <p><Ink>{idx === 2 && sound ? 'Bass channel online' : chapters[idx][2]}</Ink></p>
              </div>
              {control ? (
                <button className="primary activate" onClick={activate}>
                  <Ink>Activate show</Ink> <Arrow />
                </button>
              ) : (
                <button
                  className="next"
                  onClick={() => jump(idx + 1)}
                  aria-label={idx === 7 ? 'Go to show control' : 'Next chapter'}
                >
                  <Arrow down />
                </button>
              )}
            </section>
            <div className="progress">
              <div style={{ width: (idx / 7) * 100 + '%' }} />
            </div>
          </>
        )}
        {mode === 'show' && (
          <button className="replay" onClick={() => start()}>
            <Ink>Restart tour ↺</Ink>
          </button>
        )}
        {(mode === 'end' || mode === 'outro') && (
          <section className="endCard">
            <h2 key={caption}><Ink>
              {
                [
                  "And that's just one experience.",
                  'We go beyond the stage.',
                  "There's more to discover.",
                ][caption]
              }
            </Ink></h2>
            {mode === 'end' && (
              <div>
                <button className="primary" onClick={() => start()}>
                  <Ink>Replay experience</Ink> <Arrow />
                </button>
                <button className="textLink" onClick={film}>
                  <Ink>Watch fly-through</Ink>
                </button>
              </div>
            )}
          </section>
        )}
      </main>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        aria-label={overlay === 'film' ? 'Arena film' : 'Chapter menu'}
        className={overlay || ''}
      >
        <button className="close" onClick={close} aria-label="Close">
          <span />
        </button>
        {overlay === 'menu' && (
          <div className="navContents">
            <div className="eyebrow">
              <i />
              <Ink>Explore the arena</Ink>
            </div>
            <div className="links">
              {chapters.slice(0, 8).map(([t, n], i) => (
                <button key={t} style={{ '--row': i } as React.CSSProperties} onClick={() => start(i)}>
                  <small><Ink>{code(i)}</Ink></small>
                  <Ink>{n}</Ink>
                  <Arrow />
                </button>
              ))}
            </div>
            <div className="actions">
              <button onClick={home}><Ink>Home</Ink></button>
              <button onClick={film}>
                <Play /> <Ink>Watch fly-through</Ink>
              </button>
            </div>
          </div>
        )}
        {overlay === 'film' &&
          (filmError ? (
            <p>
              <Ink>Film unavailable.</Ink>{' '}
              <button className="textLink" onClick={() => start()}>
                <Ink>Enter the 3D venue</Ink>
              </button>
            </p>
          ) : (
            <video
              src="/tour.mp4"
              controls
              playsInline
              muted
              autoPlay
              onError={() => setFilmError(true)}
              aria-label="55-second indoor arena fly-through"
            />
          ))}
      </dialog>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
