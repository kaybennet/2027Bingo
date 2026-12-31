import { useState } from 'react'
import { useBlockPlayer, useHostPlayers, useRemovePlayer, useResetPassword } from '../api.ts'
import { Button, ErrorNote, Loaded } from './ui.tsx'

/** Before the deal players can be removed; afterwards their predictions are on cards, so only blocked. */
export function ManagePlayers({ dealt }: { dealt: boolean }) {
  const players = useHostPlayers()
  return (
    <details className="rounded-lg bg-tint p-5">
      <summary className="cursor-pointer font-bold text-ink-deep text-xl">
        Mitspielende verwalten
      </summary>
      <Loaded query={players}>
        {(list) =>
          list.length ? (
            <ul className="mt-2 divide-y-2 divide-paper">
              {list.map((player) => (
                <PlayerRow key={player.id} player={player} dealt={dealt} />
              ))}
            </ul>
          ) : (
            <p className="mt-2">Bisher ist noch niemand sonst dabei.</p>
          )
        }
      </Loaded>
    </details>
  )
}

function PlayerRow({
  player: { id, name, blocked },
  dealt,
}: {
  player: { id: number; name: string; blocked: number }
  dealt: boolean
}) {
  const [asking, setAsking] = useState<'reset' | 'expel' | null>(null)
  const reset = useResetPassword()
  const remove = useRemovePlayer()
  const block = useBlockPlayer()
  const busy = reset.isPending || remove.isPending || block.isPending
  const expelLabel = dealt ? 'Sperren' : 'Entfernen'

  function confirm() {
    if (asking === 'reset') reset.mutate(id)
    else if (dealt) block.mutate({ id, blocked: true })
    else remove.mutate(id)
    setAsking(null)
  }

  return (
    <li className="space-y-2 py-3">
      <p className="wrap-anywhere font-semibold">
        {name}
        {blocked === 1 && <span className="font-normal"> (gesperrt)</span>}
      </p>
      {asking ? (
        <>
          <p>
            {asking === 'reset'
              ? 'Damit gibt es ein neues Passwort, und das Konto wird überall abgemeldet.'
              : dealt
                ? 'Damit wird das Konto abgemeldet und ausgesperrt. Karte und Vorhersagen bleiben.'
                : 'Damit werden Konto, Vorhersagen und Stimmen endgültig gelöscht.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={confirm}>
              {asking === 'reset' ? 'Passwort zurücksetzen' : `${name} ${expelLabel.toLowerCase()}`}
            </Button>
            <Button variant="outline" onClick={() => setAsking(null)}>
              Abbrechen
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-x-5">
          <Button
            variant="quiet"
            aria-label={`Passwort von ${name} zurücksetzen`}
            disabled={busy}
            onClick={() => {
              reset.reset()
              setAsking('reset')
            }}
          >
            Passwort zurücksetzen
          </Button>
          <Button
            variant="quiet"
            aria-label={`${name} ${(blocked ? 'Entsperren' : expelLabel).toLowerCase()}`}
            disabled={busy}
            onClick={() => (blocked ? block.mutate({ id, blocked: false }) : setAsking('expel'))}
          >
            {blocked ? 'Entsperren' : expelLabel}
          </Button>
        </div>
      )}
      {reset.data && (
        <p role="status">
          Neues Passwort: <strong className="select-all">{reset.data.password}</strong>
          <br />
          Schick es jetzt an {name}. Es wird nicht noch einmal angezeigt.
        </p>
      )}
      <ErrorNote error={reset.error ?? remove.error ?? block.error} />
    </li>
  )
}
