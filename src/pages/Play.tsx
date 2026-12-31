import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { CARD_CELLS, compareScores, scoreCard } from '../../shared/bingo.ts'
import { type CardsData, useCall, useCards } from '../api.ts'
import { BingoCard } from '../components/BingoCard.tsx'
import { ManagePlayers } from '../components/ManagePlayers.tsx'
import { ErrorNote, inputClass, Loaded, PageTitle } from '../components/ui.tsx'

const dateFormat = new Intl.DateTimeFormat('de', { day: 'numeric', month: 'short' })

export function Play({ user }: { user: { id: number; isHost: boolean } }) {
  const cards = useCards()
  const params = useParams()
  const shownId = params.userId ? Number(params.userId) : user.id
  return (
    <Loaded query={cards}>
      {(data) => <Table data={data} userId={user.id} shownId={shownId} isHost={user.isHost} />}
    </Loaded>
  )
}

export function NotDealt() {
  const blank = Array.from({ length: CARD_CELLS }, () => null)
  return (
    <section className="min-w-0">
      <PageTitle title="Noch keine Karten">
        Der Host teilt sie aus, sobald Vorhersagen angenommen sind. Dann erscheint deine hier.
      </PageTitle>
      <BingoCard cells={blank} score={scoreCard(blank.map(() => 'blank'))} label="Leere Karte" />
    </section>
  )
}

function Table({
  data,
  userId,
  shownId,
  isHost,
}: {
  data: CardsData
  userId: number
  shownId: number
  isHost: boolean
}) {
  const byId = new Map(data.predictions.map((p) => [p.id, p]))
  const standings = data.cards
    .map((card) => ({
      ...card,
      score: scoreCard(
        card.cells.map((id) => (id === null ? 'blank' : (byId.get(id)?.calledAt ?? null))),
      ),
    }))
    .sort((a, b) => compareScores(a.score, b.score))
  const shown = standings.find((card) => card.userId === shownId)

  if (!shown) {
    return (
      <PageTitle title="Diese Karte gibt es nicht">
        <Link to="/play" className="text-ink underline">
          Zu deiner Karte
        </Link>
      </PageTitle>
    )
  }

  const own = shown.userId === userId
  const { hits, total, lines } = shown.score
  const status = lines.length
    ? `${lines.length === 1 ? 'Bingo!' : `${lines.length} Bingos!`} ${hits} von ${total} eingetroffen.`
    : `${hits} von ${total} eingetroffen. Fünf in einer Reihe sind ein Bingo${total < CARD_CELLS ? ', und leere Felder zählen als Freifelder' : ''}.`

  return (
    <div className="grid gap-10 lg:grid-cols-[5fr_2fr]">
      <section className="min-w-0">
        <PageTitle title={own ? 'Deine Karte' : `Karte von ${shown.name}`}>{status}</PageTitle>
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
      </section>

      <section>
        <h2 className="font-bold text-2xl text-ink-deep">Rangliste</h2>
        <ol className="mt-2 divide-y-2 divide-tint">
          {standings.map((card) => (
            <li key={card.userId}>
              <Link
                to={card.userId === userId ? '/play' : `/cards/${card.userId}`}
                aria-current={card.userId === shownId ? 'page' : undefined}
                className="flex items-baseline justify-between gap-3 px-2 py-3 hover:bg-tint aria-[current=page]:bg-tint"
              >
                <span className="wrap-anywhere min-w-0 font-semibold">
                  {card.name}
                  {card.userId === userId && <span className="font-normal"> (du)</span>}
                </span>
                <span className="shrink-0 text-right text-sm tabular-nums">
                  {card.score.firstBingoAt !== null && (
                    <strong className="block text-dab-deep">
                      Bingo am {dateFormat.format(card.score.firstBingoAt)}
                    </strong>
                  )}
                  {card.score.hits} von {card.score.total}
                </span>
              </Link>
            </li>
          ))}
        </ol>
        {isHost && (
          <div className="mt-8">
            <ManagePlayers dealt />
          </div>
        )}
      </section>

      <Predictions predictions={data.predictions} isHost={isHost} />
    </div>
  )
}

function Predictions({
  predictions,
  isHost,
}: {
  predictions: CardsData['predictions']
  isHost: boolean
}) {
  const [search, setSearch] = useState('')
  const call = useCall()
  const needle = search.trim().toLowerCase()
  const matches = predictions.filter((p) => p.text.toLowerCase().includes(needle))

  return (
    <section className="min-w-0">
      <h2 className="font-bold text-2xl text-ink-deep">Alle Vorhersagen</h2>
      <p className="mt-1">
        {isHost
          ? 'Hak eine Vorhersage ab, wenn sie eintrifft. Sie wird dann auf jeder Karte markiert.'
          : 'Der Host hakt sie ab, wenn sie eintreffen. Deine Karte aktualisiert sich von selbst.'}
      </p>
      <input
        type="search"
        aria-label="Vorhersagen durchsuchen"
        placeholder="Vorhersagen durchsuchen"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className={`mt-4 ${inputClass}`}
      />
      <ErrorNote error={call.error} />
      {!matches.length && <p className="mt-4">Keine Vorhersage passt zu „{search.trim()}“.</p>}
      <ul className="mt-2 divide-y-2 divide-tint">
        {matches.map((p) => {
          const pending = call.isPending && call.variables.id === p.id
          const called = pending ? call.variables.called : p.calledAt !== null
          const body = (
            <span className="min-w-0">
              <span className="wrap-anywhere block font-medium">{p.text}</span>
              <span className="block text-muted text-sm">
                von {p.author}
                {p.calledAt !== null && (
                  <strong className="text-dab-deep">
                    , eingetroffen am {dateFormat.format(p.calledAt)}
                  </strong>
                )}
              </span>
            </span>
          )
          return (
            <li key={p.id}>
              {isHost ? (
                <label className="flex cursor-pointer items-center gap-4 py-3">
                  <input
                    type="checkbox"
                    checked={called}
                    disabled={pending}
                    onChange={(e) => call.mutate({ id: p.id, called: e.target.checked })}
                    className="size-6 shrink-0 accent-dab-deep"
                  />
                  {body}
                </label>
              ) : (
                <div className="py-3">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
