import { Link, useParams } from 'react-router'
import { CARD_CELLS } from '../../shared/bingo.ts'
import { useCards } from '../api.ts'
import { BingoCard } from '../components/BingoCard.tsx'
import { ManagePlayers } from '../components/ManagePlayers.tsx'
import { Predictions } from '../components/Predictions.tsx'
import { Ranking } from '../components/Ranking.tsx'
import { Loaded, PageTitle } from '../components/ui.tsx'
import { standings } from '../standings.ts'

export function Play({ user }: { user: { id: number; isHost: boolean } }) {
  const cards = useCards()
  const params = useParams()
  const shownId = params.userId ? Number(params.userId) : user.id
  const own = shownId === user.id

  return (
    <section>
      {!own && (
        <Link
          to="/"
          className="inline-flex min-h-11 items-center text-muted underline underline-offset-4 hover:text-ink"
        >
          Zurück zu deiner Karte
        </Link>
      )}
      <Loaded query={cards}>
        {(data) => {
          const shown = standings(data).find((card) => card.userId === shownId)
          if (!shown) return <PageTitle title="Diese Karte gibt es nicht" />
          const { hits, total, lines } = shown.score
          const byId = new Map(data.predictions.map((p) => [p.id, p]))
          return (
            <div className={own ? 'grid items-start gap-x-8 gap-y-8 lg:grid-cols-[1fr_23rem]' : ''}>
              <div className="min-w-0 lg:sticky lg:top-2">
                <PageTitle title={own ? 'Deine Karte' : `Karte von ${shown.name}`}>
                  {lines.length > 0 && (
                    <strong className="text-dab-text">
                      {lines.length === 1 ? 'Bingo! ' : `${lines.length} Bingos! `}
                    </strong>
                  )}
                  {hits} von {total} eingetroffen.
                  {!lines.length && ' Fünf in einer Reihe sind ein Bingo.'}
                  {total < CARD_CELLS && ' Leere Felder zählen als Treffer.'}
                </PageTitle>
                <BingoCard
                  key={shown.userId}
                  label={`Bingokarte von ${shown.name}`}
                  score={shown.score}
                  cells={shown.cells.map((id) => {
                    if (id === null) return null
                    const prediction = byId.get(id)
                    return {
                      id,
                      text: prediction?.text ?? '',
                      called: prediction?.calledAt != null,
                    }
                  })}
                />
              </div>
              {own && (
                <div className="min-w-0 space-y-8 lg:pt-2">
                  <Ranking data={data} userId={user.id} />
                  <Predictions predictions={data.predictions} isHost={user.isHost} />
                  {user.isHost && <ManagePlayers />}
                </div>
              )}
            </div>
          )
        }}
      </Loaded>
    </section>
  )
}
