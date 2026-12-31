import { Link } from 'react-router'
import type { CardsData } from '../api.ts'
import { dateFormat, standings } from '../standings.ts'
import { listClass, SectionTitle } from './ui.tsx'

export function Ranking({ data, userId }: { data: CardsData; userId: number }) {
  return (
    <section>
      <SectionTitle title="Rangliste" />
      <ol className={listClass}>
        {standings(data).map((card, i) => (
          <li key={card.userId}>
            <Link
              to={card.userId === userId ? '/' : `/cards/${card.userId}`}
              className="group flex items-baseline gap-3 py-3"
            >
              <span aria-hidden="true" className="w-5 shrink-0 text-muted tabular-nums">
                {i + 1}
              </span>
              <span className="wrap-anywhere min-w-0 grow font-medium underline decoration-control underline-offset-4 group-hover:decoration-ink">
                {card.name}
                {card.userId === userId && <span className="text-muted"> (du)</span>}
              </span>
              <span className="shrink-0 text-right text-muted text-sm tabular-nums">
                {card.score.firstBingoAt !== null && (
                  <strong className="block text-dab-text">
                    Bingo am {dateFormat.format(card.score.firstBingoAt)}
                  </strong>
                )}
                {card.score.hits} von {card.score.total}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
