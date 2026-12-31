import { type Score, SIZE } from '../../shared/bingo.ts'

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
    <table className="w-full table-fixed border-separate border-spacing-0.5 rounded-lg bg-frame p-1 sm:border-spacing-1 sm:p-2">
      <caption className="sr-only">{label}</caption>
      <thead aria-hidden="true">
        <tr>
          {HEADINGS.map((heading, i) => (
            <th
              // biome-ignore lint/suspicious/noArrayIndexKey: the headings never change
              key={i}
              className="pb-1 font-extrabold text-4xl text-numeral leading-none sm:pb-2 sm:text-6xl"
            >
              {heading}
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
  )
}

function Square({ cell, winning }: { cell: Cell | null; winning: boolean }) {
  if (!cell) {
    return (
      <td className={`h-22 sm:h-28 ${winning ? 'bg-win' : 'bg-blank'}`}>
        <span className="sr-only">Leer</span>
      </td>
    )
  }
  return (
    <td
      className={`relative isolate h-22 overflow-hidden p-0.5 text-center align-middle sm:h-28 sm:p-1.5 ${winning ? 'bg-win' : 'bg-surface'}`}
    >
      {cell.called && (
        <span
          aria-hidden="true"
          className="absolute inset-0.5 -z-10 animate-dab rounded-[0.8rem_0.6rem_0.9rem_0.65rem] bg-dab sm:inset-1 sm:rounded-[1.6rem_1.2rem_1.8rem_1.3rem]"
        />
      )}
      <span
        lang="de"
        className="wrap-anywhere block hyphens-auto font-medium text-[0.65rem] tracking-tight sm:tracking-normal text-ink-deep leading-[1.15] sm:text-[0.9375rem] sm:leading-tight"
      >
        {cell.text}
      </span>
      {cell.called && <span className="sr-only"> (eingetroffen)</span>}
    </td>
  )
}
