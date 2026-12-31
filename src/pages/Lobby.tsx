import { useState } from 'react'
import { CARD_CELLS } from '../../shared/bingo.ts'
import { type OverviewPlayer, useOverview, useRemovePlayer, useSetPhase } from '../api.ts'
import { Button, Confirm, ErrorNote, Loaded, listClass, PageTitle } from '../components/ui.tsx'

/** The Play tab until the cards are dealt: who is in, how far they are, and the host's deal button. */
export function Lobby({ open, isHost }: { open: boolean; isHost: boolean }) {
  const overview = useOverview()
  return (
    <section>
      <PageTitle title="Noch keine Karten">
        {isHost
          ? 'Du bist der Host. Teil die Karten aus, wenn alle vorhergesagt und abgestimmt haben.'
          : 'Der Host teilt sie aus, wenn alle vorhergesagt und abgestimmt haben. Deine erscheint dann hier.'}
      </PageTitle>
      <Loaded query={overview}>
        {({ players, total, approved }) => (
          <>
            {isHost && <Deal open={open} total={total} approved={approved} />}
            <h2 className="mb-3 font-semibold">Mitspielende</h2>
            <ul className={listClass}>
              {players.map((p) => (
                <PlayerRow key={p.id} player={p} total={total} isHost={isHost} />
              ))}
            </ul>
          </>
        )}
      </Loaded>
    </section>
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
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="wrap-anywhere font-medium">
            {player.name}
            {player.isHost === 1 && <span className="text-muted"> (Host)</span>}
          </p>
          <p className="text-muted text-sm tabular-nums">
            {player.submitted} {player.submitted === 1 ? 'Vorhersage' : 'Vorhersagen'}, bei{' '}
            {player.reviewed} von {total} abgestimmt
          </p>
        </div>
        {isHost && player.isHost !== 1 && !confirming && (
          <Button
            variant="quiet"
            className="shrink-0 text-sm"
            aria-label={`${player.name} entfernen`}
            disabled={remove.isPending}
            onClick={() => setConfirming(true)}
          >
            Entfernen
          </Button>
        )}
      </div>
      {confirming && (
        <Confirm
          action={`${player.name} entfernen`}
          onConfirm={() => {
            setConfirming(false)
            remove.mutate(player.id)
          }}
          onCancel={() => setConfirming(false)}
        >
          Konto, Vorhersagen und Stimmen werden endgültig gelöscht.
        </Confirm>
      )}
      <ErrorNote error={remove.error} />
    </li>
  )
}

function Deal({ open, total, approved }: { open: boolean; total: number; approved: number }) {
  const setPhase = useSetPhase()
  const [confirming, setConfirming] = useState(false)
  const blanks = Math.max(0, CARD_CELLS - approved)

  return (
    <div className="mb-10">
      <p className="mb-4">
        {approved} von {total} {total === 1 ? 'Vorhersage' : 'Vorhersagen'} angenommen.{' '}
        {approved === 0
          ? 'Zum Austeilen braucht mindestens eine mehr Daumen hoch als runter.'
          : blanks > 0
            ? `Für volle Karten ${blanks === 1 ? 'fehlt noch 1' : `fehlen noch ${blanks}`}.`
            : 'Das reicht für volle Karten.'}
      </p>
      {confirming ? (
        <Confirm
          action="Endgültig austeilen"
          disabled={setPhase.isPending}
          onConfirm={() => setPhase.mutate('play')}
          onCancel={() => setConfirming(false)}
        >
          {blanks > 0 &&
            `Auf jeder Karte ${blanks === 1 ? 'bleibt 1 Feld' : `bleiben ${blanks} Felder`} leer. `}
          Danach kann niemand mehr vorhersagen, abstimmen oder neu mitspielen. Das lässt sich nicht
          rückgängig machen.
        </Confirm>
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
    </div>
  )
}
