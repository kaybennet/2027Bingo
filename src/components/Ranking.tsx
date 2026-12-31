import { Link } from 'react-router'
import type { CardsData } from '../api.ts'
import { dateFormat, standings } from '../standings.ts'
import { Avatar, listClass, SectionTitle } from './ui.tsx'

export function Ranking({ data, userId }: { data: CardsData; userId: number }) {
  return (
    <section>
      <SectionTitle title="Rangliste" />
      <ol className={listClass}>
        {standings(data).map((card, i) => (
          <li key={card.userId}>
            <Link
              to={card.userId === userId ? '/' : `/cards/${card.userId}`}
              className="group flex items-center gap-3 pt-3"
            >
              <span aria-hidden="true" className="w-3 shrink-0 text-muted tabular-nums">
                {i + 1}
              </span>
              <Avatar id={card.userId} name={card.name} />
              <span className="wrap-anywhere min-w-0 grow font-medium underline decoration-control underline-offset-4 group-hover:decoration-ink">
                {card.name}
                {card.userId === userId && <span className="text-muted"> (du)</span>}
              </span>
              <span className="shrink-0 text-right text-muted text-sm tabular-nums">
                {card.score.firstBingoAt !== null && (
                  <strong className="block text-bingo">
                    Bingo am {dateFormat.format(card.score.firstBingoAt)}
                  </strong>
                )}
                {card.score.hits} von {card.score.total}
              </span>
            </Link>
            <div
              aria-hidden="true"
              className="mt-3 mb-4 h-1.5 overflow-hidden rounded-full bg-line"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${card.score.lines.length ? 'bg-bingo' : 'bg-mark'}`}
                style={{ width: `${(card.score.hits / Math.max(1, card.score.total)) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
