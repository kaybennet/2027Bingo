import { Link, useParams } from 'react-router'
import { CARD_CELLS } from '../../shared/bingo.ts'
import { useCards } from '../api.ts'
import { BingoCard } from '../components/BingoCard.tsx'
import { Loaded, PageTitle } from '../components/ui.tsx'
import { standings } from '../standings.ts'

export function Play({ userId }: { userId: number }) {
  const cards = useCards()
  const params = useParams()
  const shownId = params.userId ? Number(params.userId) : userId
  const own = shownId === userId

  return (
    <section>
      {!own && (
        <Link
          to="/ranking"
          className="mb-2 inline-flex min-h-11 items-center text-muted underline underline-offset-4 hover:text-ink"
        >
          Zurück zur Rangliste
        </Link>
      )}
      <Loaded query={cards}>
        {(data) => {
          const shown = standings(data).find((card) => card.userId === shownId)
          if (!shown) return <PageTitle title="Diese Karte gibt es nicht" />
          const { hits, total, lines } = shown.score
          const byId = new Map(data.predictions.map((p) => [p.id, p]))
          return (
            <>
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
                  return { id, text: prediction?.text ?? '', called: prediction?.calledAt != null }
                })}
              />
            </>
          )
        }}
      </Loaded>
    </section>
  )
}
