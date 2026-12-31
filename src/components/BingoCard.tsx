import { type Score, SIZE } from '../../shared/bingo.ts'

export type Cell = { id: number; text: string; called: boolean }

/** A square board, as large as the screen height allows. Without actions it is just a picture. */
export function BingoCard({
  cells,
  score,
  label,
  onToggle,
  onInfo,
}: {
  cells: (Cell | null)[]
  score: Score
  label: string
  /** Only the host can mark squares; for everyone else a click opens the info. */
  onToggle?: (cell: Cell) => void
  onInfo?: (cell: Cell) => void
}) {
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
                  winning={winning.has(r * SIZE + c)}
                  onToggle={onToggle}
                  onInfo={onInfo}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Square({
  cell,
  winning,
  onToggle,
  onInfo,
}: {
  cell: Cell | null
  winning: boolean
  onToggle?: (cell: Cell) => void
  onInfo?: (cell: Cell) => void
}) {
  // Five squares and six gaps of 1cqw make up the full width.
  const shape = 'relative h-[18.8cqw] rounded-lg p-0'
  if (!cell) {
    return (
      <td className={`border ${winning ? 'border-yellow' : 'border-line'} ${shape}`}>
        <span className="sr-only">Leer</span>
      </td>
    )
  }
  const act = onToggle ?? onInfo
  const text = (
    <span
      lang="de"
      className={`wrap-anywhere line-clamp-4 relative hyphens-auto text-[clamp(0.65rem,2.2cqw,1.25rem)] leading-[1.15] @lg:line-clamp-5 ${act ? '' : 'text-muted'} ${cell.called ? 'font-bold' : 'font-medium'}`}
    >
      {cell.text}
    </span>
  )
  const box =
    'absolute inset-0 grid place-items-center overflow-hidden rounded-lg px-[0.8cqw] text-center'
  if (!act) {
    return (
      <td className={shape}>
        <div className={`bg-line/60 ${box}`}>{text}</div>
      </td>
    )
  }
  // A square that came true is green, and gold once it is part of a bingo.
  const color = cell.called
    ? `text-paper ${winning ? 'bg-yellow hover:bg-yellow/80' : 'bg-green hover:bg-green/80'}`
    : onToggle
      ? 'bg-line/60 hover:bg-green/30'
      : 'bg-line/60 hover:bg-line'
  return (
    <td className={`group ${shape}`}>
      <button
        type="button"
        aria-pressed={onToggle && cell.called}
        onClick={() => act(cell)}
        className={`pt-[15px] transition duration-150 hover:scale-[1.03] active:scale-95 @lg:pt-4 ${color} ${box}`}
      >
        {cell.called && (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute inset-0 m-auto size-[90%] animate-stamp opacity-30"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 13l5 5L20 6" />
          </svg>
        )}
        {text}
        {cell.called && <span className="sr-only"> (eingetroffen)</span>}
      </button>
      {onInfo && (
        <button
          type="button"
          aria-label={`Info: ${cell.text}`}
          onClick={() => onInfo(cell)}
          // Touch screens have no hover, so it always shows there.
          className={`absolute top-0 right-0 grid size-6 content-start justify-end rounded-lg p-[3px] transition hover:bg-ink hover:text-paper focus-visible:opacity-100 group-hover:opacity-100 @lg:size-8 @lg:place-content-center [@media(hover:hover)]:not-group-hover:not-focus-visible:opacity-0 ${cell.called ? 'text-paper' : 'text-ink/70'}`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-3 @lg:size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 7.5v.01" />
          </svg>
        </button>
      )}
    </td>
  )
}
