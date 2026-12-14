import { useEffect, useCallback, useRef } from 'react'

export const KeyCodes = {
  RED: 403,
  GREEN: 404,
  YELLOW: 405,
  BLUE: 406,
  BACK: 461,
  EXIT: 10009,
  OK: 13,
  ENTER: 13,
  UP: 38,
  DOWN: 40,
  LEFT: 37,
  RIGHT: 39,
  PLAY: 415,
  PAUSE: 19,
  STOP: 413,
  REWIND: 412,
  FAST_FORWARD: 417,
  CHANNEL_UP: 427,
  CHANNEL_DOWN: 428,
  SEARCH: 10131,
  ZERO: 48,
  ONE: 49,
  TWO: 50,
  THREE: 51,
  FOUR: 52,
  FIVE: 53,
  SIX: 54,
  SEVEN: 55,
  EIGHT: 56,
  NINE: 57,
} as const

export type KeyHandler = (key: number) => boolean

interface FocusableElement {
  element: HTMLElement
  onKeyDown: KeyHandler
}

const focusableRegistry: FocusableElement[] = []
let currentIndex = -1

export function registerFocusable(element: HTMLElement, onKeyDown: KeyHandler): () => void {
  const entry = { element, onKeyDown }
  focusableRegistry.push(entry)
  return () => {
    const idx = focusableRegistry.indexOf(entry)
    if (idx >= 0) focusableRegistry.splice(idx, 1)
  }
}

function findNearestInDirection(
  from: DOMRect,
  direction: 'up' | 'down' | 'left' | 'right',
): number {
  let bestIdx = -1
  let bestScore = Infinity
  const cx = from.left + from.width / 2
  const cy = from.top + from.height / 2

  for (let i = 0; i < focusableRegistry.length; i++) {
    const el = focusableRegistry[i].element
    if (!el.isConnected) continue
    const rect = el.getBoundingClientRect()
    const ecx = rect.left + rect.width / 2
    const ecy = rect.top + rect.height / 2
    let score: number
    if (direction === 'up' && ecy < cy) {
      score = (cy - ecy) + Math.abs(ecx - cx) * 2
    } else if (direction === 'down' && ecy > cy) {
      score = (ecy - cy) + Math.abs(ecx - cx) * 2
    } else if (direction === 'left' && ecx < cx) {
      score = (cx - ecx) * 2 + Math.abs(ecy - cy)
    } else if (direction === 'right' && ecx > cx) {
      score = (ecx - cx) * 2 + Math.abs(ecy - cy)
    } else {
      continue
    }
    if (score < bestScore) {
      bestScore = score
      bestIdx = i
    }
  }
  return bestIdx
}

export function useTVRemote() {
  const handlerRef = useRef<KeyHandler | null>(null)

  const setHandler = useCallback((handler: KeyHandler | null) => {
    handlerRef.current = handler
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.keyCode || e.which

      if (handlerRef.current && handlerRef.current(key)) {
        e.preventDefault()
        e.stopPropagation()
        return
      }

      const current = focusableRegistry.findIndex((f) => f.element === document.activeElement || f.element.contains(document.activeElement))
      const activeEntry = current >= 0 ? focusableRegistry[current] : null

      if (activeEntry && activeEntry.onKeyDown(key)) {
        e.preventDefault()
        e.stopPropagation()
        return
      }

      switch (key) {
        case KeyCodes.UP:
        case KeyCodes.DOWN:
        case KeyCodes.LEFT:
        case KeyCodes.RIGHT: {
          const dir = key === KeyCodes.UP ? 'up' : key === KeyCodes.DOWN ? 'down' : key === KeyCodes.LEFT ? 'left' : 'right'
          const activeEl = document.activeElement as HTMLElement
          const fromRect = activeEl?.getBoundingClientRect()
          const nextIdx = fromRect ? findNearestInDirection(fromRect, dir) : -1
          if (nextIdx >= 0) {
            focusableRegistry[nextIdx].element.focus()
            e.preventDefault()
            e.stopPropagation()
          }
          break
        }
        case KeyCodes.OK:
        case KeyCodes.ENTER: {
          const activeEl = document.activeElement as HTMLElement
          if (activeEl) activeEl.click()
          e.preventDefault()
          break
        }
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  return { setHandler }
}

export function useFocusable<T extends HTMLElement = HTMLDivElement>(
  onKeyDown: KeyHandler,
  deps: unknown[] = [],
): React.RefObject<T> {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    return registerFocusable(el, onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return ref
}

export function Focusable({
  children,
  onKeyDown,
  onClick,
  className = '',
  style,
  autoFocus = false,
}: {
  children: React.ReactNode
  onKeyDown?: KeyHandler
  onClick?: () => void
  className?: string
  style?: React.CSSProperties
  autoFocus?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const handler: KeyHandler = (key) => {
      if (key === KeyCodes.OK || key === KeyCodes.ENTER) {
        onClick?.()
        return true
      }
      return onKeyDown?.(key) ?? false
    }
    const unregister = registerFocusable(el, handler)
    if (autoFocus) {
      setTimeout(() => el.focus(), 50)
    }
    return unregister
  }, [onKeyDown, onClick, autoFocus])

  return (
    <div
      ref={ref}
      className={`focusable ${className}`}
      style={style}
      tabIndex={0}
      onClick={onClick}
    >
      {children}
    </div>
  )
}
