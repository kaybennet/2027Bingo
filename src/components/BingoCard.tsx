import { type Score, SIZE } from '../../shared/bingo.ts'
import { Ball } from './Balls.tsx'

const HEADINGS = ['2', '0', '2', '7', '!']

export type Cell = { id: number; text: string; called: boolean }

export function BingoCard({
  cells,
  score,
  label,
}: {
  cells: (Cell | null)[]
  score: Score
  label: string
}) {
  const winning = new Set(score.lines.flatMap((line) => line.cells))
  const rows = Array.from({ length: SIZE }, (_, r) => cells.slice(r * SIZE, (r + 1) * SIZE))
  return (
    // The negative margin lets the squares line up with the text and use the full phone width.
    <div className="-mx-3 sm:-mx-1">
      <table className="w-full table-fixed border-separate border-spacing-1">
        <caption className="sr-only">{label}</caption>
        <thead aria-hidden="true">
          <tr>
            {HEADINGS.map((heading, i) => (
              <th
                // biome-ignore lint/suspicious/noArrayIndexKey: the headings never change
                key={i}
                className="pb-1 sm:pb-2"
              >
                <Ball index={i} className="size-10 text-2xl sm:size-14 sm:text-4xl">
                  {heading}
                </Ball>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: squares never move
            <tr key={r}>
              {row.map((cell, c) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: squares never move
                <Square key={c} cell={cell} winning={winning.has(r * SIZE + c)} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Square({ cell, winning }: { cell: Cell | null; winning: boolean }) {
  const ring = winning ? 'outline-2 outline-ink -outline-offset-2' : ''
  if (!cell) {
    return (
      <td className={`h-24 rounded-lg border border-line sm:h-28 ${ring}`}>
        <span className="sr-only">Leer</span>
      </td>
    )
  }
  return (
    <td
      className={`relative isolate h-24 rounded-lg bg-surface p-1 text-center align-middle sm:h-28 sm:p-2 ${ring}`}
    >
      {cell.called && (
        <span aria-hidden="true" className="absolute inset-0 -z-10 animate-dab rounded-lg bg-dab" />
      )}
      <span
        lang="de"
        className="wrap-anywhere block hyphens-auto font-medium text-[0.6875rem] leading-[1.15] tracking-tight sm:text-sm sm:leading-tight sm:tracking-normal"
      >
        {cell.text}
      </span>
      {cell.called && <span className="sr-only"> (eingetroffen)</span>}
    </td>
  )
}
