import { useState } from 'react'
import { CARD_CELLS } from '../../shared/bingo.ts'
import { type OverviewPlayer, useOverview, useRemovePlayer, useSetPhase } from '../api.ts'
import { ManagePredictions } from './ManagePredictions.tsx'
import { RenameForm } from './RenameForm.tsx'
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
  const [mode, setMode] = useState<'rename' | 'remove' | null>(null)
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
            {player.submitted} geschrieben, {player.reviewed} von {total - player.submitted}{' '}
            bewertet
          </p>
        </div>
        {isHost && !mode && (
          <div className="flex shrink-0 flex-col items-end text-sm">
            <Button
              variant="quiet"
              aria-label={`${player.name} umbenennen`}
              disabled={remove.isPending}
              onClick={() => setMode('rename')}
            >
              Umbenennen
            </Button>
            {player.isHost !== 1 && (
              <Button
                variant="quiet"
                aria-label={`${player.name} entfernen`}
                disabled={remove.isPending}
                onClick={() => setMode('remove')}
              >
                Entfernen
              </Button>
            )}
          </div>
        )}
      </div>
      {mode === 'rename' && (
        <RenameForm id={player.id} name={player.name} onDone={() => setMode(null)} />
      )}
      {mode === 'remove' && (
        <Confirm
          action={`${player.name} entfernen`}
          onConfirm={() => {
            setMode(null)
            remove.mutate(player.id)
          }}
          onCancel={() => setMode(null)}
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
  const [managing, setManaging] = useState(false)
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
          <Button variant="outline" onClick={() => setManaging(true)}>
            Alle Vorhersagen
          </Button>
        </div>
      )}
      <ErrorNote error={setPhase.error} />
      {managing && <ManagePredictions onClose={() => setManaging(false)} />}
    </div>
  )
}
