import { useState } from 'react'
import { type Score, SIZE } from '../../shared/bingo.ts'

export type Cell = { id: number; text: string; called: boolean }

/** A square board, as large as the screen height allows. Long texts are cut off until tapped. */
export function BingoCard({
  cells,
  score,
  label,
  placeholder = false,
}: {
  cells: (Cell | null)[]
  score: Score
  label: string
  /** Shows the squares as mere examples. */
  placeholder?: boolean
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const selected = cells.find((cell) => cell && cell.id === selectedId)
  const winning = new Set(score.lines.flatMap((line) => line.cells))
  const rows = Array.from({ length: SIZE }, (_, r) => cells.slice(r * SIZE, (r + 1) * SIZE))
  return (
    <div className="@container max-w-[max(28rem,calc(100dvh-15rem))]">
      <table
        aria-label={label}
        className="w-full table-fixed border-separate border-spacing-[1cqw] rounded-2xl bg-surface"
      >
        <tbody>
          {rows.map((row, r) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: squares never move
            <tr key={r}>
              {row.map((cell, c) => (
                <Square
                  // biome-ignore lint/suspicious/noArrayIndexKey: squares never move
                  key={c}
                  cell={cell}
                  placeholder={placeholder}
                  winning={winning.has(r * SIZE + c)}
                  selected={cell !== null && cell.id === selectedId}
                  onSelect={() => setSelectedId(cell && cell.id !== selectedId ? cell.id : null)}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p
        aria-live="polite"
        className="wrap-anywhere mt-4 text-center font-medium text-lg empty:hidden"
      >
        {selected?.text}
      </p>
    </div>
  )
}

function Square({
  cell,
  placeholder,
  winning,
  selected,
  onSelect,
}: {
  cell: Cell | null
  placeholder: boolean
  winning: boolean
  selected: boolean
  onSelect: () => void
}) {
  const ring = winning ? 'outline-2 outline-ink -outline-offset-2' : ''
  // Five squares and six gaps of 1cqw make up the full width.
  const shape = `relative isolate h-[18.8cqw] rounded-lg p-0 ${ring}`
  if (!cell) {
    return (
      <td className={`border border-line ${shape}`}>
        <span className="sr-only">Leer</span>
      </td>
    )
  }
  return (
    <td className={`bg-line/60 ${shape}`}>
      {cell.called && (
        <span aria-hidden="true" className="absolute inset-0 -z-10 animate-dab rounded-lg bg-dab" />
      )}
      <button
        type="button"
        aria-pressed={selected}
        disabled={placeholder}
        onClick={onSelect}
        className="absolute inset-0 grid place-items-center overflow-hidden rounded-lg p-[0.8cqw] disabled:text-muted aria-pressed:outline-2 aria-pressed:outline-yellow aria-pressed:-outline-offset-2"
      >
        <span
          lang="de"
          className="wrap-anywhere line-clamp-5 hyphens-auto font-medium text-[clamp(0.65rem,2.2cqw,1.25rem)] leading-[1.15] @lg:line-clamp-6"
        >
          {cell.text}
        </span>
        {cell.called && <span className="sr-only"> (eingetroffen)</span>}
      </button>
    </td>
  )
}
