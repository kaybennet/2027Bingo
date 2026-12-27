import { useState } from 'react'
import { CARD_CELLS, type Phase } from '../../shared/bingo.ts'
import { useOverview, useSetPhase } from '../api.ts'
import { ManagePlayers } from './ManagePlayers.tsx'
import { Button, ErrorNote, Loaded } from './ui.tsx'

export function Players({ phase, isHost }: { phase: Exclude<Phase, 'play'>; isHost: boolean }) {
  const overview = useOverview()
  return (
    <aside className="space-y-8">
      <Loaded query={overview}>
        {({ players, total, approved }) => (
          <>
            {isHost && <HostPanel phase={phase} total={total} approved={approved} />}
            <section>
              <h2 className="font-bold text-ink text-xl">Players</h2>
              <ul className="mt-2 divide-y-2 divide-tint">
                {players.map((p) => (
                  <li key={p.id} className="flex justify-between gap-4 py-2">
                    <span className="wrap-anywhere min-w-0 font-medium">
                      {p.name}
                      {p.isHost === 1 && <span className="font-normal"> (host)</span>}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {phase === 'submit'
                        ? `${p.submitted} submitted`
                        : `${p.reviewed} of ${total - p.submitted} reviewed`}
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

function HostPanel({
  phase,
  total,
  approved,
}: {
  phase: 'submit' | 'review'
  total: number
  approved: number
}) {
  const setPhase = useSetPhase()
  const [confirming, setConfirming] = useState(false)
  const missing = CARD_CELLS - (phase === 'submit' ? total : approved)

  return (
    <section className="space-y-3 rounded-lg bg-tint p-5">
      <h2 className="font-bold text-ink text-xl">You’re the host</h2>
      {phase === 'submit' ? (
        <>
          <p>
            {total} {total === 1 ? 'prediction' : 'predictions'} so far.{' '}
            {missing > 0
              ? `A full card takes ${CARD_CELLS} approved ones. With fewer, some squares stay blank.`
              : `A full card takes ${CARD_CELLS} approved ones. Extras make the cards differ more.`}
          </p>
          <Button disabled={setPhase.isPending} onClick={() => setPhase.mutate('review')}>
            Close submissions and start review
          </Button>
        </>
      ) : (
        <>
          <p>
            {approved} of {total} approved.{' '}
            {missing > 0
              ? `If you deal now, every card gets ${missing} blank ${missing === 1 ? 'square' : 'squares'}.`
              : 'That’s enough to fill the cards.'}
          </p>
          {confirming ? (
            <div className="space-y-3">
              <p className="font-semibold">
                {missing > 0 && `${missing} of ${CARD_CELLS} squares will stay blank for good. `}
                Dealing ends reviews and closes the game to new players. It can’t be undone.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button disabled={setPhase.isPending} onClick={() => setPhase.mutate('play')}>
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
                onClick={() => setPhase.mutate('submit')}
              >
                Reopen submissions
              </Button>
            </div>
          )}
        </>
      )}
      <ErrorNote error={setPhase.error} />
    </section>
  )
}
