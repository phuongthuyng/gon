import { useEffect, useRef, useState } from 'react'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Adds `is-visible` to every `.reveal` element inside the returned ref once it scrolls into view. */
export function useRevealOnScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const items = Array.from(root.querySelectorAll<HTMLElement>('.reveal'))
    if (!('IntersectionObserver' in window) || reducedMotion()) {
      items.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible')
            io.unobserve(e.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    )
    items.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return ref
}

/** Counts from 0 to `to` the first time it becomes visible. */
export function CountUp({ to, duration = 1600, locale = 'vi-VN' }: { to: number; duration?: number; locale?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [value, setValue] = useState(() => (reducedMotion() ? to : 0))
  useEffect(() => {
    const el = ref.current
    if (!el || reducedMotion() || !('IntersectionObserver' in window)) {
      setValue(to)
      return
    }
    let frame = 0
    const io = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      io.disconnect()
      const start = performance.now()
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / duration)
        setValue(Math.round(to * (1 - Math.pow(1 - p, 3))))
        if (p < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [to, duration])
  return <span ref={ref}>{value.toLocaleString(locale)}</span>
}

/** Types each word, waits, deletes it, then moves to the next one. */
export function Typewriter({ words, className }: { words: string[]; className?: string }) {
  const [text, setText] = useState(() => (reducedMotion() ? (words[0] ?? '') : ''))
  useEffect(() => {
    if (reducedMotion() || words.length === 0) return
    let i = 0
    let n = 0
    let deleting = false
    let timer: ReturnType<typeof setTimeout>
    const step = () => {
      const word = words[i % words.length] ?? ''
      n += deleting ? -1 : 1
      setText(word.slice(0, n))
      let delay = deleting ? 45 : 95
      if (!deleting && n === word.length) {
        deleting = true
        delay = 2200
      } else if (deleting && n === 0) {
        deleting = false
        i++
        delay = 350
      }
      timer = setTimeout(step, delay)
    }
    timer = setTimeout(step, 900)
    return () => clearTimeout(timer)
  }, [words])
  return (
    <span className={className}>
      {text}
      <span className="caret" />
    </span>
  )
}

/** Small parallax tilt that follows the pointer. */
export function useTilt<T extends HTMLElement>(max = 6) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || reducedMotion() || !window.matchMedia('(pointer: fine)').matches) return
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      el.style.transform = `perspective(1200px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`
    }
    const leave = () => {
      el.style.transform = ''
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [max])
  return ref
}
