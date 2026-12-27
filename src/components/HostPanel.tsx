import { useState } from 'react'
import { useNavigate } from 'react-router'
import { CARD_CELLS } from '../../shared/bingo.ts'
import { useOverview, useSetPhase } from '../api.ts'
import { ManagePlayers } from './ManagePlayers.tsx'
import { Button, ErrorNote, Loaded } from './ui.tsx'

/** Side column shown on every page until the cards are dealt. */
export function Players({ open, isHost }: { open: boolean; isHost: boolean }) {
  const overview = useOverview()
  return (
    <aside className="space-y-8">
      <Loaded query={overview}>
        {({ players, total, approved }) => (
          <>
            {isHost && <HostPanel open={open} total={total} approved={approved} />}
            <section>
              <h2 className="font-bold text-ink-deep text-xl">Players</h2>
              <ul className="mt-2 divide-y-2 divide-tint">
                {players.map((p) => (
                  <li key={p.id} className="py-2">
                    <span className="wrap-anywhere block font-medium">
                      {p.name}
                      {p.isHost === 1 && <span className="font-normal"> (host)</span>}
                    </span>
                    <span className="text-muted text-sm tabular-nums">
                      {p.submitted} submitted, {p.reviewed} of {total - p.submitted} reviewed
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            {isHost && <ManagePlayers dealt={false} />}
          </>
        )}
      </Loaded>
    </aside>
  )
}

function HostPanel({ open, total, approved }: { open: boolean; total: number; approved: number }) {
  const setPhase = useSetPhase()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const blanks = Math.max(0, CARD_CELLS - approved)

  // This panel unmounts as soon as the deal is known, which would drop a mutate() callback.
  const deal = () =>
    setPhase.mutateAsync('play').then(
      () => navigate('/play'),
      () => {}, // shown below through setPhase.error
    )

  return (
    <section className="space-y-3 rounded-lg bg-tint p-5">
      <h2 className="font-bold text-ink-deep text-xl">You’re the host</h2>
      <p>
        {approved} of {total} {total === 1 ? 'prediction' : 'predictions'} approved.{' '}
        {approved === 0
          ? 'You can deal once at least one is approved by another player.'
          : blanks > 0
            ? `If you deal now, every card gets ${blanks} blank ${blanks === 1 ? 'square' : 'squares'}.`
            : 'That’s enough to fill the cards.'}
      </p>
      {confirming ? (
        <div className="space-y-3">
          <p className="font-semibold">
            {blanks > 0 && `${blanks} of ${CARD_CELLS} squares will stay blank for good. `}
            Dealing ends predicting and voting, and closes the game to new players. It can’t be
            undone.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={setPhase.isPending} onClick={deal}>
              Deal for good
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Not yet
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button disabled={approved === 0} onClick={() => setConfirming(true)}>
            Deal the cards
          </Button>
          <Button
            variant="outline"
            disabled={setPhase.isPending}
            onClick={() => setPhase.mutate(open ? 'review' : 'submit')}
          >
            {open ? 'Close submissions' : 'Reopen submissions'}
          </Button>
        </div>
      )}
      <ErrorNote error={setPhase.error} />
    </section>
  )
}
