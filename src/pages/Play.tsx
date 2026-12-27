import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { CARD_CELLS, compareScores, scoreCard } from '../../shared/bingo.ts'
import { type CardsData, useCall, useCards } from '../api.ts'
import { BingoCard } from '../components/BingoCard.tsx'
import { ManagePlayers } from '../components/ManagePlayers.tsx'
import { ErrorNote, inputClass, Loaded, PageTitle } from '../components/ui.tsx'

const dateFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' })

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
      <PageTitle title="No cards yet">
        The host deals them once some predictions are approved. Then yours shows up here.
      </PageTitle>
      <BingoCard cells={blank} score={scoreCard(blank.map(() => 'blank'))} label="Empty card" />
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
      <PageTitle title="No such card">
        <Link to="/play" className="text-ink underline">
          Go to your card
        </Link>
      </PageTitle>
    )
  }

  const own = shown.userId === userId
  const { hits, total, lines } = shown.score
  const status = lines.length
    ? `${lines.length === 1 ? 'Bingo!' : `${lines.length} bingos!`} ${hits} of ${total} came true.`
    : `${hits} of ${total} came true. Five in a row makes a bingo${total < CARD_CELLS ? ', and blank squares count as free' : ''}.`

  return (
    <div className="grid gap-10 lg:grid-cols-[5fr_2fr]">
      <section className="min-w-0">
        <PageTitle title={own ? 'Your card' : `${shown.name}’s card`}>{status}</PageTitle>
        <BingoCard
          key={shown.userId}
          label={`${shown.name}’s bingo card`}
          score={shown.score}
          cells={shown.cells.map((id) => {
            if (id === null) return null
            const prediction = byId.get(id)
            return { id, text: prediction?.text ?? '', called: prediction?.calledAt != null }
          })}
        />
      </section>

      <section>
        <h2 className="font-bold text-2xl text-ink-deep">Standings</h2>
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
                  {card.userId === userId && <span className="font-normal"> (you)</span>}
                </span>
                <span className="shrink-0 text-right text-sm tabular-nums">
                  {card.score.firstBingoAt !== null && (
                    <strong className="block text-dab-deep">
                      Bingo on {dateFormat.format(card.score.firstBingoAt)}
                    </strong>
                  )}
                  {card.score.hits} of {card.score.total}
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
      <h2 className="font-bold text-2xl text-ink-deep">All predictions</h2>
      <p className="mt-1">
        {isHost
          ? 'Tick a prediction when it comes true. It gets marked on every card.'
          : 'The host ticks these off as they come true, and your card updates by itself.'}
      </p>
      <input
        type="search"
        aria-label="Search predictions"
        placeholder="Search predictions"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className={`mt-4 ${inputClass}`}
      />
      <ErrorNote error={call.error} />
      {!matches.length && <p className="mt-4">No prediction matches “{search.trim()}”.</p>}
      <ul className="mt-2 divide-y-2 divide-tint">
        {matches.map((p) => {
          const pending = call.isPending && call.variables.id === p.id
          const called = pending ? call.variables.called : p.calledAt !== null
          const body = (
            <span className="min-w-0">
              <span className="wrap-anywhere block font-medium">{p.text}</span>
              <span className="block text-muted text-sm">
                by {p.author}
                {p.calledAt !== null && (
                  <strong className="text-dab-deep">
                    , came true {dateFormat.format(p.calledAt)}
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
