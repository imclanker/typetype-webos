import { useState, useCallback, useEffect, useRef } from 'react'
import { Focusable, KeyCodes, registerFocusable } from '../hooks/useTVRemote'

const ROWS: string[][] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
]

const SHIFT_ROWS: string[][] = [
  ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
]

const EXTRA_KEYS = ['-', '_', '.', '/', ':', '@', '+', '=']

interface OnScreenKeyboardProps {
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
  onClose?: () => void
  placeholder?: string
}

export default function OnScreenKeyboard({ value, onChange, onSubmit, onClose, placeholder }: OnScreenKeyboardProps) {
  const [shift, setShift] = useState(false)
  const [showExtra, setShowExtra] = useState(false)
  const displayRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const rows = shift ? SHIFT_ROWS : ROWS

  const pressKey = useCallback((key: string) => {
    onChange(value + key)
    if (shift) setShift(false)
  }, [value, onChange, shift])

  const backspace = useCallback(() => {
    onChange(value.slice(0, -1))
  }, [value, onChange])

  const clear = useCallback(() => {
    onChange('')
  }, [onChange])

  const pressEnter = useCallback(() => {
    onSubmit?.()
  }, [onSubmit])

  // Register the display area as focusable so it receives OK key
  useEffect(() => {
    const el = displayRef.current
    if (!el) return
    return registerFocusable(el, (key) => {
      if (key === KeyCodes.OK || key === KeyCodes.ENTER) {
        onSubmit?.()
        return true
      }
      if (key === KeyCodes.BACK) {
        onClose?.()
        return true
      }
      return false
    })
  }, [onSubmit, onClose])

  // Handle global back key to close keyboard
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const key = e.keyCode || e.which
      if (key === KeyCodes.BACK && containerRef.current?.contains(document.activeElement)) {
        onClose?.()
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('keydown', handler, true)
    return () => window.removeEventListener('keydown', handler, true)
  }, [onClose])

  const allKeys = showExtra ? EXTRA_KEYS : []

  return (
    <div ref={containerRef} style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
      {/* Text display */}
      <div
        ref={displayRef}
        tabIndex={0}
        style={{
          width: 700,
          minHeight: 56,
          padding: '12px 20px',
          fontSize: 22,
          borderRadius: 8,
          border: '2px solid var(--border)',
          background: 'var(--bg-card)',
          color: value ? 'var(--text-primary)' : 'var(--text-hint)',
          wordBreak: 'break-all',
        }}
      >
        {value || placeholder || ''}
        <span style={{ display: 'inline-block', width: 2, height: 22, background: 'var(--accent)', marginLeft: 2, verticalAlign: 'middle', animation: 'blink 1s infinite' }} />
      </div>

      {/* Keyboard grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} style={{ display: 'flex', gap: 6 }}>
            {row.map((key) => (
              <Focusable
                key={key}
                onClick={() => pressKey(key)}
                style={{
                  width: row.length === 10 ? 56 : 68,
                  height: 52,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 20,
                  fontWeight: 500,
                  background: 'var(--bg-card)',
                  borderRadius: 6,
                  color: 'var(--text-primary)',
                  textTransform: shift ? 'uppercase' : 'none',
                }}
              >
                {key}
              </Focusable>
            ))}
          </div>
        ))}

        {/* Bottom row: extra keys toggle, shift, space, backspace, clear, enter */}
        <div style={{ display: 'flex', gap: 6 }}>
          <Focusable
            onClick={() => setShowExtra(!showExtra)}
            style={keyStyle(70, showExtra)}
          >
            {showExtra ? 'ABC' : '123'}
          </Focusable>
          <Focusable
            onClick={() => setShift(!shift)}
            style={keyStyle(70, shift)}
          >
            ⇧
          </Focusable>
          {showExtra && allKeys.map((k) => (
            <Focusable key={k} onClick={() => pressKey(k)} style={keyStyle(50)}>
              {k}
            </Focusable>
          ))}
          <Focusable onClick={() => onChange(value + ' ')} style={keyStyle(160)}>
            Space
          </Focusable>
          <Focusable onClick={backspace} style={keyStyle(70)}>
            ⌫
          </Focusable>
          <Focusable onClick={clear} style={keyStyle(70)}>
            Clear
          </Focusable>
          <Focusable onClick={pressEnter} style={{ ...keyStyle(90), background: 'var(--accent)', color: 'white', fontWeight: 600 }}>
            Done
          </Focusable>
        </div>
      </div>

      <style>{`
        @keyframes blink {
          0%, 50% { opacity: 1; }
          51%, 100% { opacity: 0; }
        }
      `}</style>
    </div>
  )
}

function keyStyle(width: number, active = false) {
  return {
    width,
    height: 52,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 18,
    fontWeight: 500,
    background: active ? 'var(--accent)' : 'var(--bg-card)',
    color: active ? 'white' : 'var(--text-primary)',
    borderRadius: 6,
  } as React.CSSProperties
}
