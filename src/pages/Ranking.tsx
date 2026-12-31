import { Link } from 'react-router'
import { useCards } from '../api.ts'
import { ManagePlayers } from '../components/ManagePlayers.tsx'
import { Loaded, listClass, PageTitle } from '../components/ui.tsx'
import { dateFormat, standings } from '../standings.ts'

export function Ranking({ user }: { user: { id: number; isHost: boolean } }) {
  const cards = useCards()
  return (
    <section>
      <PageTitle title="Rangliste">
        Wer zuerst ein Bingo hat, liegt vorn. Tipp auf einen Namen, um die Karte zu sehen.
      </PageTitle>
      <Loaded query={cards}>
        {(data) => (
          <ol className={listClass}>
            {standings(data).map((card, i) => (
              <li key={card.userId}>
                <Link
                  to={card.userId === user.id ? '/play' : `/cards/${card.userId}`}
                  className="group flex items-baseline gap-4 py-4"
                >
                  <span aria-hidden="true" className="w-5 shrink-0 text-muted tabular-nums">
                    {i + 1}
                  </span>
                  <span className="wrap-anywhere min-w-0 grow font-medium underline-offset-4 group-hover:underline">
                    {card.name}
                    {card.userId === user.id && <span className="text-muted"> (du)</span>}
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
        )}
      </Loaded>
      {user.isHost && <ManagePlayers />}
    </section>
  )
}
