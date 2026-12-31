import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { CARD_CELLS } from '../../shared/bingo.ts'
import { useCall, useCards } from '../api.ts'
import { BingoCard } from '../components/BingoCard.tsx'
import { Confetti } from '../components/Confetti.tsx'
import { ManagePlayers } from '../components/ManagePlayers.tsx'
import { Modal } from '../components/Modal.tsx'
import { Ranking } from '../components/Ranking.tsx'
import { ErrorNote, Loaded, PageTitle } from '../components/ui.tsx'
import { dateFormat, standings } from '../standings.ts'

export function Play({ user }: { user: { id: number; isHost: boolean } }) {
  const cards = useCards()
  const params = useParams()
  const shownId = params.userId ? Number(params.userId) : user.id
  const own = shownId === user.id
  // Players mark their own card, the host any.
  const canMark = own || user.isHost
  const call = useCall()
  const [infoId, setInfoId] = useState<number | null>(null)

  return (
    <section className={own ? '' : 'mx-auto max-w-[max(28rem,calc(100dvh-15rem))]'}>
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
          const { total, lines } = shown.score
          const info = data.predictions.find((p) => p.id === infoId)
          const byId = new Map(data.predictions.map((p) => [p.id, p]))
          return (
            <div
              className={
                own
                  ? 'grid items-start justify-center gap-12 lg:gap-16 lg:grid-cols-[minmax(0,max(28rem,calc(100dvh-15rem)))_minmax(18rem,24rem)]'
                  : ''
              }
            >
              <div className="min-w-0 lg:sticky lg:top-6">
                <PageTitle title={own ? 'Deine Karte' : `Karte von ${shown.name}`}>
                  {lines.length > 0 && (
                    <strong className="text-yellow">
                      {lines.length === 1 ? 'Bingo! ' : `${lines.length} Bingos! `}
                    </strong>
                  )}
                  {total < CARD_CELLS && 'Leere Felder zählen als Treffer. '}
                  {canMark && 'Klick auf ein Feld, wenn es eingetroffen ist.'}
                </PageTitle>
                <ErrorNote error={call.error} />
                <Confetti key={`confetti-${shown.userId}`} bingos={lines.length} />
                <BingoCard
                  key={shown.userId}
                  label={`Bingokarte von ${shown.name}`}
                  score={shown.score}
                  onToggle={
                    canMark ? ({ id, called }) => call.mutate({ id, called: !called }) : undefined
                  }
                  onInfo={({ id }) => setInfoId(id)}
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
                <div className="min-w-0 space-y-12">
                  <Ranking data={data} userId={user.id} />
                  {user.isHost && <ManagePlayers />}
                </div>
              )}
              {info && (
                <Modal compact title="Vorhersage" onClose={() => setInfoId(null)}>
                  <p className="wrap-anywhere font-bold text-2xl leading-snug">{info.text}</p>
                  <p className="mt-4 text-muted">von {info.author}</p>
                  {info.calledAt === null ? (
                    <p className="text-muted">Noch nicht eingetroffen</p>
                  ) : (
                    <p className="text-green">Eingetroffen am {dateFormat.format(info.calledAt)}</p>
                  )}
                </Modal>
              )}
            </div>
          )
        }}
      </Loaded>
    </section>
  )
}
