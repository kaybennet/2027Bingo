import { useState } from 'react'
import { CARD_CELLS } from '../../shared/bingo.ts'
import { type OverviewPlayer, useOverview, useRemovePlayer, useSetPhase } from '../api.ts'
import { Avatar, Button, Confirm, ErrorNote, Loaded, listClass, SectionTitle } from './ui.tsx'

/** Who is in and how far they are, with the host's deal button. */
export function Players({ open, isHost }: { open: boolean; isHost: boolean }) {
  const overview = useOverview()
  return (
    <section>
      <SectionTitle title="Mitspielende" />
      <Loaded query={overview}>
        {({ players, total, approved }) => (
          <>
            {isHost && <Deal open={open} approved={approved} />}
            <ul className={`sm:grid-cols-2 lg:grid-cols-1 ${listClass}`}>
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
    <li className="py-4">
      <div className="flex items-center justify-between gap-3">
        <Avatar id={player.id} initials={player.initials} />
        <div className="min-w-0 grow">
          <p className="wrap-anywhere font-medium">
            {player.name}
            {player.isHost === 1 && <span className="text-muted"> (Host)</span>}
          </p>
          <p className="text-muted text-sm tabular-nums">
            {player.submitted} {player.submitted === 1 ? 'Vorhersage' : 'Vorhersagen'}, bei{' '}
            {player.reviewed}/{total} abgestimmt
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

function Deal({ open, approved }: { open: boolean; approved: number }) {
  const setPhase = useSetPhase()
  const [confirming, setConfirming] = useState(false)
  const blanks = Math.max(0, CARD_CELLS - approved)

  return (
    <div className="mb-8">
      {blanks > 0 && (
        <p className="mb-4 text-muted">
          {approved} von {CARD_CELLS} nötigen Vorhersagen angenommen
        </p>
      )}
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
          <Button variant="soft" disabled={approved === 0} onClick={() => setConfirming(true)}>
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
