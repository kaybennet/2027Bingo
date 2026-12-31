import { type CSSProperties, useEffect, useRef, useState } from 'react'

const COLORS = ['bg-bingo', 'bg-mark', 'bg-lime', 'bg-bar', 'bg-control']
const PIECES = 70
const SHOW_MS = 4_000

const randomPiece = (_: unknown, i: number) => ({
  color: COLORS[i % COLORS.length],
  style: {
    left: `${Math.random() * 100}%`,
    '--delay': `${Math.random() * 500}ms`,
    '--duration': `${1800 + Math.random() * 1500}ms`,
    '--drift': `${Math.random() * 240 - 120}px`,
    '--spin': `${Math.random() * 1440 - 720}deg`,
  } as CSSProperties,
})

/** Rains once whenever `bingos` goes up while the page is open. */
export function Confetti({ bingos }: { bingos: number }) {
  const before = useRef(bingos)
  const [pieces, setPieces] = useState<ReturnType<typeof randomPiece>[]>([])

  useEffect(() => {
    const won = bingos > before.current
    before.current = bingos
    if (!won || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setPieces(Array.from({ length: PIECES }, randomPiece))
    const timer = setTimeout(() => setPieces([]), SHOW_MS)
    return () => {
      clearTimeout(timer)
      setPieces([])
    }
  }, [bingos])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map(({ color, style }, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never change places
          key={i}
          style={style}
          className={`absolute top-0 h-4 w-2 animate-fall rounded-sm ${color}`}
        />
      ))}
    </div>
  )
}
