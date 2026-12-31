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
              <h2 className="font-bold text-ink-deep text-xl">Mitspielende</h2>
              <ul className="mt-2 divide-y-2 divide-tint">
                {players.map((p) => (
                  <li key={p.id} className="py-2">
                    <span className="wrap-anywhere block font-medium">
                      {p.name}
                      {p.isHost === 1 && <span className="font-normal"> (Host)</span>}
                    </span>
                    <span className="text-muted text-sm tabular-nums">
                      {p.submitted} eingereicht, bei {p.reviewed} von {total} abgestimmt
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
      <h2 className="font-bold text-ink-deep text-xl">Du bist der Host</h2>
      <p>
        {approved} von {total} {total === 1 ? 'Vorhersage' : 'Vorhersagen'} angenommen.{' '}
        {approved === 0
          ? 'Du kannst austeilen, sobald mindestens eine mehr Daumen hoch als runter hat.'
          : blanks > 0
            ? `Wenn du jetzt austeilst, ${blanks === 1 ? 'bleibt auf jeder Karte 1 Feld' : `bleiben auf jeder Karte ${blanks} Felder`} leer.`
            : 'Das reicht, um die Karten zu füllen.'}
      </p>
      {confirming ? (
        <div className="space-y-3">
          <p className="font-semibold">
            {blanks > 0 &&
              `${blanks} von ${CARD_CELLS} Feldern ${blanks === 1 ? 'bleibt' : 'bleiben'} dauerhaft leer. `}
            Nach dem Austeilen kann niemand mehr vorhersagen, abstimmen oder neu mitspielen. Das
            lässt sich nicht rückgängig machen.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={setPhase.isPending} onClick={deal}>
              Endgültig austeilen
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Noch nicht
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button disabled={approved === 0} onClick={() => setConfirming(true)}>
            Karten austeilen
          </Button>
          <Button
            variant="outline"
            disabled={setPhase.isPending}
            onClick={() => setPhase.mutate(open ? 'review' : 'submit')}
          >
            {open ? 'Einreichen beenden' : 'Einreichen wieder öffnen'}
          </Button>
        </div>
      )}
      <ErrorNote error={setPhase.error} />
    </section>
  )
}
