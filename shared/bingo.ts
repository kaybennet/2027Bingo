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

/** When a square's prediction came true, null if it hasn't, or 'blank' if it has no prediction. */
export type CellState = number | null | 'blank'

export type Score = {
  hits: number
  /** Squares that hold a prediction. */
  total: number
  /** Completed lines, each with the time its last square was called. */
  lines: { cells: number[]; at: number }[]
  firstBingoAt: number | null
}

/** Blanks are free squares: a line is won when all its predictions came true, if it has any. */
export function scoreCard(states: CellState[]): Score {
  const filled = states.filter((state) => state !== 'blank')
  const lines = LINES.flatMap((cells) => {
    const times = cells.map((i) => states[i] ?? null).filter((state) => state !== 'blank')
    return times.length && times.every((t) => t !== null) ? [{ cells, at: Math.max(...times) }] : []
  })
  return {
    hits: filled.filter((t) => t !== null).length,
    total: filled.length,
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
