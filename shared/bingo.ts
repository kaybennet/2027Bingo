export const YEAR = 2027
export const MAX_PREDICTIONS = 10
export const MAX_LENGTH = 80
export const SIZE = 5
export const CARD_CELLS = SIZE * SIZE

export type Phase = 'submit' | 'review' | 'play'

const range = Array.from({ length: SIZE }, (_, i) => i)

/** Cell indexes (row-major) of all 12 winning lines: rows, columns, diagonals. */
export const LINES: number[][] = [
  ...range.map((r) => range.map((c) => r * SIZE + c)),
  ...range.map((c) => range.map((r) => r * SIZE + c)),
  range.map((i) => i * SIZE + i),
  range.map((i) => i * SIZE + (SIZE - 1 - i)),
]

export type Score = {
  hits: number
  /** Completed lines, each with the time its last square was called. */
  lines: { cells: number[]; at: number }[]
  firstBingoAt: number | null
}

/** `calledAt` holds, per cell, when its prediction came true (or null). */
export function scoreCard(calledAt: (number | null)[]): Score {
  const lines = LINES.flatMap((cells) => {
    const times = cells.map((i) => calledAt[i] ?? null)
    return times.every((t) => t !== null) ? [{ cells, at: Math.max(...times) }] : []
  })
  return {
    hits: calledAt.filter((t) => t !== null).length,
    lines,
    firstBingoAt: lines.length ? Math.min(...lines.map((l) => l.at)) : null,
  }
}

/** Earliest bingo ranks first; players without one are ranked by squares hit. */
export function compareScores(a: Score, b: Score): number {
  if (a.firstBingoAt !== b.firstBingoAt) {
    return (a.firstBingoAt ?? Infinity) - (b.firstBingoAt ?? Infinity)
  }
  return b.lines.length - a.lines.length || b.hits - a.hits
}
