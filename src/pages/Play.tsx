import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useCards, useMark } from '../api.ts'
import { BingoCard } from '../components/BingoCard.tsx'
import { Confetti } from '../components/Confetti.tsx'
import { EditForm } from '../components/EditForm.tsx'
import { ManagePlayers } from '../components/ManagePlayers.tsx'
import { Modal } from '../components/Modal.tsx'
import { Ranking } from '../components/Ranking.tsx'
import { Button, ErrorNote, Loaded, PageTitle } from '../components/ui.tsx'
import { dateFormat, standings } from '../standings.ts'

export function Play({ user }: { user: { id: number; isHost: boolean } }) {
  const cards = useCards()
  const params = useParams()
  const shownId = params.userId ? Number(params.userId) : user.id
  const own = shownId === user.id
  const mark = useMark(user.id)
  const [infoId, setInfoId] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const closeInfo = () => {
    setInfoId(null)
    setEditing(false)
  }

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
          const { lines } = shown.score
          const info = data.predictions.find((p) => p.id === infoId)
          const names = new Map(data.cards.map((card) => [card.userId, card.name]))
          const byId = new Map(data.predictions.map((p) => [p.id, p]))
          const cells = shown.cells.map((id) => {
            const prediction = id === null ? undefined : byId.get(id)
            if (!prediction) return null
            const called = prediction.marks.some((m) => m.userId === shownId)
            return {
              id: prediction.id,
              text: prediction.text,
              called,
              // Others say it came true, so this player may want to mark it as well.
              suggested: own && !called && prediction.marks.length > 0,
            }
          })
          return (
            <div
              className={
                own
                  ? 'grid grid-cols-1 items-start justify-center gap-12 lg:gap-16 lg:grid-cols-[minmax(0,max(28rem,calc(100dvh-15rem)))_minmax(18rem,24rem)]'
                  : ''
              }
            >
              <div className="min-w-0 lg:sticky lg:top-6">
                <PageTitle title={own ? 'Deine Karte' : `Karte von ${shown.name}`}>
                  {lines.length > 0 && (
                    <strong className="text-bingo">
                      {lines.length === 1 ? 'Bingo!' : `${lines.length} Bingos!`}
                    </strong>
                  )}
                </PageTitle>
                <ErrorNote error={mark.error} />
                <Confetti key={`confetti-${shown.userId}`} bingos={lines.length} />
                <BingoCard
                  key={shown.userId}
                  label={`Bingokarte von ${shown.name}`}
                  score={shown.score}
                  onToggle={
                    own ? ({ id, called }) => mark.mutate({ id, marked: !called }) : undefined
                  }
                  onInfo={({ id }) => setInfoId(id)}
                  cells={cells}
                />
              </div>
              {own && (
                <div className="min-w-0 space-y-12">
                  <Ranking data={data} userId={user.id} />
                  {user.isHost && <ManagePlayers />}
                </div>
              )}
              {info && (
                <Modal compact title="Vorhersage" onClose={closeInfo}>
                  {editing ? (
                    <EditForm
                      asHost
                      id={info.id}
                      text={info.text}
                      onDone={() => setEditing(false)}
                    />
                  ) : (
                    <p className="wrap-anywhere font-bold text-2xl leading-snug">{info.text}</p>
                  )}
                  <p className="mt-4 text-muted">von {info.author}</p>
                  {info.marks.length ? (
                    <p className="text-hint">
                      Markiert von{' '}
                      {info.marks
                        .map(({ userId, at }) => {
                          const name = userId === user.id ? 'dir' : names.get(userId)
                          return `${name} (${dateFormat.format(at)})`
                        })
                        .join(', ')}
                    </p>
                  ) : (
                    <p className="text-muted">Noch von niemandem markiert</p>
                  )}
                  {user.isHost && !editing && (
                    <Button
                      variant="quiet"
                      className="mt-2 self-start text-sm"
                      onClick={() => setEditing(true)}
                    >
                      Bearbeiten
                    </Button>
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
