import { Link } from 'react-router'
import { type CellState, SIZE } from '../../shared/bingo.ts'
import type { CardsData } from '../api.ts'
import { dateFormat, standings } from '../standings.ts'
import { Avatar, listClass, SectionTitle } from './ui.tsx'

export function Ranking({ data, userId }: { data: CardsData; userId: number }) {
  return (
    <section>
      <SectionTitle title="Rangliste" />
      <ol className={listClass}>
        {standings(data).map((card, i) => {
          const own = card.userId === userId
          const entry = (
            <>
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="w-3 shrink-0 text-muted tabular-nums">
                  {i + 1}
                </span>
                <Avatar id={card.userId} initials={card.initials} />
                <span className="wrap-anywhere min-w-0 grow font-medium">
                  {card.name}
                  {own && <span className="text-muted"> (du)</span>}
                </span>
                <span className="shrink-0 text-right text-muted text-sm tabular-nums">
                  {card.score.firstBingoAt !== null && (
                    <strong className="block text-bingo">
                      Bingo am {dateFormat.format(card.score.firstBingoAt)}
                    </strong>
                  )}
                  {card.score.hits} von {card.score.total}
                </span>
                <MiniBoard
                  states={card.states}
                  winning={card.score.lines.flatMap((l) => l.cells)}
                />
                {/* Your own card is already on this page, so only the others get an arrow. */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  className={`-mr-1 size-5 shrink-0 text-control transition duration-200 group-hover:translate-x-0.5 group-hover:text-sky ${own ? 'invisible max-sm:hidden' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M7.5 4.5L13 10l-5.5 5.5" />
                </svg>
              </div>
            </>
          )
          return (
            <li key={card.userId} className="py-1">
              {own ? (
                <div className="py-3">{entry}</div>
              ) : (
                <Link
                  to={`/cards/${card.userId}`}
                  className="group -mx-3 block rounded-xl px-3 py-3 transition duration-200 hover:bg-tile"
                >
                  {entry}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** The player's board as a thumbnail, to see how close they are to a line. */
function MiniBoard({ states, winning }: { states: CellState[]; winning: number[] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 49 49" className="size-11 shrink-0">
      {states.map((state, i) => (
        <rect
          // biome-ignore lint/suspicious/noArrayIndexKey: squares never move
          key={i}
          x={(i % SIZE) * 10}
          y={Math.floor(i / SIZE) * 10}
          width="9"
          height="9"
          rx="1.5"
          className={
            winning.includes(i)
              ? 'fill-bingo'
              : state === null
                ? 'fill-line'
                : state === 'blank'
                  ? 'fill-surface'
                  : 'fill-mark'
          }
        />
      ))}
    </svg>
  )
}
