import { useEffect, useRef } from 'react'

// A silent, independent canvas for the sound decision. Unmount before WebGL starts.
export function TileWaves({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) return
    const ctx = context
    let frame = 0,
      previous = 0,
      width = 0,
      height = 0,
      step = 0
    const red = getComputedStyle(canvas).getPropertyValue('--red').trim()
    function draw(t: number) {
      ctx.fillStyle = '#030102'
      ctx.fillRect(0, 0, width, height)
      ctx.fillStyle = red
      for (let x = 0; x < width + step; x += step) {
        const u = x / width
        const crest =
          0.49 + 0.21 * Math.sin(5 * u + t * 0.63 - 1.9) + 0.086 * Math.cos(9 * u - t * 0.61 + 1.8)
        const echo = 0.48 + 0.34 * Math.sin(4.4 * u - t * 0.42 - 1.92)
        for (let y = 0; y < height + step; y += step) {
          const v = y / height
          const seed = Math.sin(x * 23.41 + y * 12.85) * 43758.5
          const shade = seed - Math.floor(seed)
          const d = Math.abs(v - crest + 0.028 * Math.sin(12 * u + 17 * v + t))
          const e = Math.abs(v - echo)
          const pulse = 0.5 + 0.5 * Math.cos(17 * u - 8 * v + t + shade * 2)
          const wave = 0.66 * Math.exp(-d * 16) + 0.26 * Math.exp(-e * 10) + 0.09 * pulse
          const fade = Math.min(1, Math.pow((u - 0.5) * 2.6, 2) + Math.pow((v - 0.5) * 2.65, 2))
          ctx.globalAlpha = Math.min(
            0.94,
            (0.035 + wave) * (0.39 + 0.83 * shade) * (0.16 + 0.84 * fade),
          )
          const size = step * (0.66 + 0.23 * pulse)
          const drift = step * 0.28 * Math.sin(9 * u + 15 * v + t)
          ctx.fillRect(x - size / 2, y - size / 2 + drift, size, size)
        }
      }
      ctx.globalAlpha = 1
    }
    function resize() {
      width = canvas.clientWidth
      height = canvas.clientHeight
      const scale = Math.min(1.5, devicePixelRatio)
      canvas.width = width * scale
      canvas.height = height * scale
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      step = Math.max(10, Math.round(Math.max(width, height) / 87))
      draw(previous / 1000)
    }
    function loop(now: number) {
      if (now - previous >= 32) {
        previous = now
        draw(now / 1000)
      }
      frame = requestAnimationFrame(loop)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    if (!reduced) frame = requestAnimationFrame(loop)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [reduced])
  return <canvas ref={ref} className="tileWaves" aria-hidden="true" />
}
