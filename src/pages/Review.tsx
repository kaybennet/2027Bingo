import { useState } from 'react'
import { type ReviewItem, useRemovePrediction, useReviews, useVote } from '../api.ts'
import { Button, Confirm, ErrorNote, Loaded, listClass, PageTitle } from '../components/ui.tsx'

export function Review({ isHost }: { isHost: boolean }) {
  const reviews = useReviews()
  const vote = useVote()

  return (
    <section>
      <PageTitle title="Was kommt ins Spiel?">
        Stimm bei jeder Vorhersage ab. Mit mehr Ja als Nein ist sie dabei.
      </PageTitle>
      <Loaded query={reviews}>
        {(items) => {
          const left = items.filter((item) => item.vote === null).length
          if (!items.length) return <p>Bisher hat niemand eine Vorhersage eingereicht.</p>
          return (
            <>
              <p className="mb-3 font-semibold tabular-nums">
                {left ? `Noch ${left} von ${items.length} offen` : 'Du hast überall abgestimmt'}
              </p>
              <ErrorNote error={vote.error} />
              <ul className={listClass}>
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
    <li className="py-4">
      <div className="space-y-3">
        <div>
          <p className="wrap-anywhere font-medium leading-snug">{item.text}</p>
          <p className="wrap-anywhere text-muted text-sm">
            von {item.author}
            {item.mine === 1 && ' (du)'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Thumb up count={item.approvals} item={item} pressed={vote === 1} onVote={onVote} />
          <Thumb
            up={false}
            count={item.rejections}
            item={item}
            pressed={vote === 0}
            onVote={onVote}
          />
          {isHost && !confirming && (
            <Button
              variant="quiet"
              className="ml-auto text-sm"
              aria-label={`Entfernen: ${item.text}`}
              disabled={remove.isPending}
              onClick={() => setConfirming(true)}
            >
              Entfernen
            </Button>
          )}
        </div>
      </div>
      {confirming && (
        <Confirm
          action="Vorhersage entfernen"
          onConfirm={() => {
            setConfirming(false)
            remove.mutate(item.id)
          }}
          onCancel={() => setConfirming(false)}
        >
          Sie wird für alle endgültig gelöscht.
        </Confirm>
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
    ? 'border-control hover:bg-line'
    : up
      ? 'border-green bg-green text-paper'
      : 'border-orange bg-orange text-paper'
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`${up ? 'Ja' : 'Nein'}, bisher ${count}: ${item.text}`}
      onClick={() => onVote(up)}
      className={`flex min-h-11 min-w-22 items-center justify-center gap-2 rounded-lg border px-2 sm:min-w-28 font-semibold tabular-nums transition-colors ${color}`}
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
      {up ? 'Ja' : 'Nein'}
      <span className="font-normal">{count}</span>
    </button>
  )
}
