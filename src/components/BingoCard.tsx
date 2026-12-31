import { type Score, SIZE } from '../../shared/bingo.ts'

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
    // The negative margin lets the squares use the full width of the screen.
    <div className="-mx-2 sm:-mx-1">
      <table className="w-full table-fixed border-separate border-spacing-1">
        <caption className="sr-only">{label}</caption>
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

// Five rows fill what the header and title leave of the screen.
const HEIGHT = 'h-[max(6rem,calc((100dvh-11.5rem)/5))]'

function Square({ cell, winning }: { cell: Cell | null; winning: boolean }) {
  const ring = winning ? 'outline-2 outline-ink -outline-offset-2' : ''
  if (!cell) {
    return (
      <td className={`rounded-lg border border-line ${HEIGHT} ${ring}`}>
        <span className="sr-only">Leer</span>
      </td>
    )
  }
  return (
    <td
      className={`relative isolate rounded-lg bg-surface p-0.5 text-center align-middle sm:p-2 ${HEIGHT} ${ring}`}
    >
      {cell.called && (
        <span aria-hidden="true" className="absolute inset-0 -z-10 animate-dab rounded-lg bg-dab" />
      )}
      <span
        lang="de"
        className="wrap-anywhere block hyphens-auto font-medium text-[0.625rem] leading-tight tracking-tight sm:tracking-normal sm:text-base xl:text-lg xl:leading-tight"
      >
        {cell.text}
      </span>
      {cell.called && <span className="sr-only"> (eingetroffen)</span>}
    </td>
  )
}
