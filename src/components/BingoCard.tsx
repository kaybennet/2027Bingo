import { type Score, SIZE } from '../../shared/bingo.ts'

export type Cell = {
  id: number
  text: string
  called: boolean
  /** Others marked it, but not the owner of this card. */
  suggested?: boolean
}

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
  /** Left out on cards the viewer can't mark, where a click opens the info. */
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
  const { called, suggested } = cell
  return (
    <td className={`group ${shape}`}>
      <button
        type="button"
        aria-pressed={onToggle && called}
        onClick={() => act(cell)}
        className={`cursor-pointer pt-[15px] ring-1 ring-inset transition duration-200 ease-out hover:z-10 hover:-translate-y-1 hover:shadow-xl active:translate-y-0 active:scale-90 active:duration-75 @lg:pt-4 ${box} ${
          called
            ? `text-paper ring-transparent ${winning ? 'shadow-lg shadow-yellow/25 hover:shadow-yellow/40' : 'hover:shadow-green/30'}`
            : suggested
              ? 'border-2 border-green border-dashed bg-green/10 ring-transparent hover:bg-green/25 hover:shadow-black/50'
              : `bg-line/60 ring-white/5 hover:bg-line hover:shadow-black/50 ${onToggle ? 'hover:ring-2 hover:ring-green' : 'hover:ring-control'}`
        }`}
      >
        {called && (
          // The key replays the effect when a green square turns gold.
          <span key={String(winning)} aria-hidden="true" className="absolute inset-0">
            <span
              className={`absolute inset-0 animate-fill rounded-lg ${winning ? 'bg-yellow' : 'bg-green'}`}
            />
            {winning && (
              <span className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-white/50 blur-sm" />
            )}
          </span>
        )}
        {(called || onToggle) && (
          <CheckBadge
            className={
              called
                ? 'animate-pop bg-paper text-ink'
                : suggested
                  ? 'animate-pulse bg-green/25 text-green'
                  : 'scale-50 bg-green/25 text-green opacity-0 transition group-hover:scale-100 group-hover:opacity-100'
            }
          />
        )}
        {text}
        {called && <span className="sr-only"> (eingetroffen)</span>}
        {suggested && <span className="sr-only"> (von anderen markiert)</span>}
      </button>
      {called && (
        <span
          key={String(winning)}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 animate-ripple rounded-lg opacity-0 ${winning ? 'text-yellow' : 'text-green'}`}
        />
      )}
      {onInfo && (
        <button
          type="button"
          aria-label={`Info: ${cell.text}`}
          onClick={() => onInfo(cell)}
          // Touch screens have no hover, so it always shows there.
          className={`absolute top-0 right-0 z-20 grid size-6 cursor-pointer content-start justify-end p-[3px] transition duration-200 hover:scale-125 @lg:size-8 @lg:place-content-center @lg:group-hover:-translate-y-1 [@media(hover:hover)]:not-group-hover:not-focus-visible:opacity-0 ${called ? 'text-paper' : 'text-ink'}`}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-3 @lg:size-5">
            <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.2" />
            <circle cx="10" cy="5.8" r="1.3" fill="currentColor" />
            <path d="M10 9.2v5.3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </td>
  )
}

function CheckBadge({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute top-[3px] left-[3px] grid size-3 place-items-center rounded-full @lg:top-1.5 @lg:left-1.5 @lg:size-5 ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="size-full"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5.5 10.5l3 3 6-6.5" />
      </svg>
    </span>
  )
}
