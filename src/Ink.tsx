import { useEffect, type CSSProperties } from 'react'

// Keep a single readable text node for screen readers, find-in-page and tests.
// The decorative letters have stable layout boxes. Only their faces move.
export function Ink({ children }: { children: string }) {
  let index = 0
  return (
    <span className="ink">
      <span className="inkText">{children}</span>
      <span aria-hidden="true">
        {children.split(' ').map((word, i) => (
          <span key={i}>
            {i > 0 && ' '}
            <span className="inkWord">
              {Array.from(word, (char, j) => (
                <span
                  key={j}
                  className="inkSlot"
                  data-char={char}
                  style={{ '--letter': index++ } as CSSProperties}
                />
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  )
}

export function useInk(reduced: boolean) {
  useEffect(() => {
    if (reduced) return
    let frame = 0,
      x = 0,
      y = 0,
      release = 0
    let active = new Set<HTMLElement>()
    function paint() {
      frame = 0
      const next = new Map<HTMLElement, number>()
      const scope = document.querySelector('dialog[open]') || document
      for (const text of scope.querySelectorAll<HTMLElement>('.ink')) {
        const box = text.getBoundingClientRect()
        if (
          !box.width ||
          x < box.left - 150 ||
          x > box.right + 150 ||
          y < box.top - 150 ||
          y > box.bottom + 150
        )
          continue
        const radius = Math.min(
          150,
          Math.max(38, parseFloat(getComputedStyle(text).fontSize) * 2.35),
        )
        for (const slot of text.querySelectorAll<HTMLElement>('.inkSlot')) {
          const rect = slot.getBoundingClientRect()
          const dx = x - rect.left - rect.width / 2,
            dy = y - rect.top - rect.height / 2
          const d = Math.hypot(dx, dy * 1.28) / radius
          if (d < 1) next.set(slot, (1 - d * d) ** 3)
        }
      }
      for (const slot of active) if (!next.has(slot)) slot.style.removeProperty('--lift')
      for (const [slot, value] of next) slot.style.setProperty('--lift', value.toFixed(3))
      active = new Set(next.keys())
    }
    function clear() {
      cancelAnimationFrame(frame)
      frame = 0
      for (const slot of active) slot.style.removeProperty('--lift')
      active.clear()
    }
    function leave(event: PointerEvent) {
      if (event.pointerType !== 'touch') clear()
    }
    function point(event: PointerEvent) {
      if (event.pointerType === 'touch' && event.type !== 'pointerdown') return
      clearTimeout(release)
      x = event.clientX
      y = event.clientY
      if (!frame) frame = requestAnimationFrame(paint)
      if (event.pointerType === 'touch') release = window.setTimeout(clear, 260)
    }
    window.addEventListener('pointermove', point, { passive: true })
    window.addEventListener('pointerdown', point, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    window.addEventListener('blur', clear)
    window.addEventListener('scroll', clear, { passive: true, capture: true })
    return () => {
      clear()
      clearTimeout(release)
      window.removeEventListener('pointermove', point)
      window.removeEventListener('pointerdown', point)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('blur', clear)
      window.removeEventListener('scroll', clear, true)
    }
  }, [reduced])
}
