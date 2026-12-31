import { useState } from 'react'
import { type ReviewItem, useRemovePrediction, useReviews, useVote } from '../api.ts'
import { Button, ErrorNote, Loaded, PageTitle } from '../components/ui.tsx'

export function Review({ open, isHost }: { open: boolean; isHost: boolean }) {
  const reviews = useReviews(open)
  const vote = useVote()

  return (
    <section>
      <PageTitle title="Was kommt auf die Karten?">
        {open
          ? 'Gib jeder Vorhersage einen Daumen hoch oder runter. Mit mehr Daumen hoch als runter kommt sie ins Spiel.'
          : 'Die Karten sind ausgeteilt, die Abstimmung ist vorbei.'}
      </PageTitle>
      {open && (
        <Loaded query={reviews}>
          {(items) => {
            const done = items.filter((item) => item.vote !== null).length
            if (!items.length) return <p>Bisher hat niemand eine Vorhersage eingereicht.</p>
            return (
              <>
                <p className="mb-3 font-semibold tabular-nums">
                  {done === items.length
                    ? 'Du hast überall abgestimmt. Bis zum Austeilen kannst du deine Meinung noch ändern.'
                    : `Du hast bei ${done} von ${items.length} abgestimmt`}
                </p>
                <ErrorNote error={vote.error} />
                <ul className="space-y-2">
                  {items.map((item) => {
                    // Show the click at once instead of waiting for the server.
                    const pending = vote.isPending && vote.variables.id === item.id
                    return (
                      <Item
                        key={item.id}
                        item={item}
                        vote={pending ? Number(vote.variables.approve) : item.vote}
                        onVote={(approve) => vote.mutate({ id: item.id, approve })}
                        isHost={isHost}
                      />
                    )
                  })}
                </ul>
              </>
            )
          }}
        </Loaded>
      )}
    </section>
  )
}

function Item({
  item,
  vote,
  onVote,
  isHost,
}: {
  item: ReviewItem
  vote: number | null
  onVote: (approve: boolean) => void
  isHost: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  const remove = useRemovePrediction()

  return (
    <li className="space-y-3 rounded-lg border-2 border-tint bg-surface p-3 pl-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="wrap-anywhere font-medium text-lg leading-snug">{item.text}</p>
          <p className="wrap-anywhere text-muted text-sm">
            von {item.author}
            {item.mine === 1 && ' (du)'}
          </p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {isHost && !confirming && (
            <Button
              variant="quiet"
              className="mr-2"
              aria-label={`Entfernen: ${item.text}`}
              disabled={remove.isPending}
              onClick={() => setConfirming(true)}
            >
              Entfernen
            </Button>
          )}
          <Thumb up count={item.approvals} item={item} pressed={vote === 1} onVote={onVote} />
          <Thumb
            up={false}
            count={item.rejections}
            item={item}
            pressed={vote === 0}
            onVote={onVote}
          />
        </div>
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto">Diese Vorhersage endgültig aus dem Spiel entfernen?</p>
          <Button
            onClick={() => {
              setConfirming(false)
              remove.mutate(item.id)
            }}
          >
            Ja, entfernen
          </Button>
          <Button variant="outline" onClick={() => setConfirming(false)}>
            Abbrechen
          </Button>
        </div>
      )}
      <ErrorNote error={remove.error} />
    </li>
  )
}

function Thumb({
  up,
  count,
  item,
  pressed,
  onVote,
}: {
  up: boolean
  count: number
  item: ReviewItem
  pressed: boolean
  onVote: (approve: boolean) => void
}) {
  const color = !pressed
    ? 'border-line text-ink-deep hover:bg-tint'
    : up
      ? 'border-fill bg-fill text-white'
      : 'border-drop bg-drop text-white'
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`Daumen ${up ? 'hoch' : 'runter'}, bisher ${count}: ${item.text}`}
      onClick={() => onVote(up)}
      className={`flex min-h-11 min-w-16 items-center justify-center gap-2 rounded-md border-2 px-3 font-semibold tabular-nums transition-colors ${color}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={`size-5 ${up ? '' : '-scale-y-100'}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
      </svg>
      {count}
    </button>
  )
}
