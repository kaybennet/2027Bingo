import { Link } from 'react-router'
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
                {/* Your own card is already on this page, so only the others get an arrow. */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  className={`-mr-1 size-5 shrink-0 text-control transition duration-200 group-hover:translate-x-0.5 group-hover:text-sage ${own ? 'invisible max-sm:hidden' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M7.5 4.5L13 10l-5.5 5.5" />
                </svg>
              </div>
              <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${card.score.lines.length ? 'bg-bingo' : 'bg-mark'}`}
                  style={{ width: `${(card.score.hits / Math.max(1, card.score.total)) * 100}%` }}
                />
              </div>
            </>
          )
          return (
            <li key={card.userId} className="px-0!">
              {own ? (
                <div className="px-4 pt-3 pb-4">{entry}</div>
              ) : (
                <Link
                  to={`/cards/${card.userId}`}
                  className="group block rounded-xl px-4 pt-3 pb-4 transition duration-200 hover:bg-tile"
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
