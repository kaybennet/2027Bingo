import { useState } from 'react'
import { useNavigate } from 'react-router'
import { CARD_CELLS } from '../../shared/bingo.ts'
import { type OverviewPlayer, useOverview, useRemovePlayer, useSetPhase } from '../api.ts'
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
                  <PlayerRow key={p.id} player={p} total={total} isHost={isHost} />
                ))}
              </ul>
            </section>
          </>
        )}
      </Loaded>
    </aside>
  )
}

function PlayerRow({
  player,
  total,
  isHost,
}: {
  player: OverviewPlayer
  total: number
  isHost: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  const remove = useRemovePlayer()
  return (
    <li className="space-y-2 py-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="wrap-anywhere block font-medium">
            {player.name}
            {player.isHost === 1 && <span className="font-normal"> (Host)</span>}
          </span>
          <span className="text-muted text-sm tabular-nums">
            {player.submitted} eingereicht, bei {player.reviewed} von {total} abgestimmt
          </span>
        </div>
        {isHost && player.isHost !== 1 && !confirming && (
          <Button
            variant="quiet"
            className="shrink-0"
            aria-label={`${player.name} entfernen`}
            disabled={remove.isPending}
            onClick={() => setConfirming(true)}
          >
            Entfernen
          </Button>
        )}
      </div>
      {confirming && (
        <>
          <p>Damit werden Konto, Vorhersagen und Stimmen endgültig gelöscht.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setConfirming(false)
                remove.mutate(player.id)
              }}
            >
              {player.name} entfernen
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Abbrechen
            </Button>
          </div>
        </>
      )}
      <ErrorNote error={remove.error} />
    </li>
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
