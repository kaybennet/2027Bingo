import { useState } from 'react'
import { useBlockPlayer, useHostPlayers, useResetPassword } from '../api.ts'
import { Button, ErrorNote, Loaded } from './ui.tsx'

/** Shown after the deal: predictions are on cards by then, so players can only be blocked. */
export function ManagePlayers() {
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
                <PlayerRow key={player.id} player={player} />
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
}: {
  player: { id: number; name: string; blocked: number }
}) {
  const [asking, setAsking] = useState<'reset' | 'block' | null>(null)
  const reset = useResetPassword()
  const block = useBlockPlayer()
  const busy = reset.isPending || block.isPending

  function confirm() {
    if (asking === 'reset') reset.mutate(id)
    else block.mutate({ id, blocked: true })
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
              : 'Damit wird das Konto abgemeldet und ausgesperrt. Karte und Vorhersagen bleiben.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={confirm}>
              {asking === 'reset' ? 'Passwort zurücksetzen' : `${name} sperren`}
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
            aria-label={`${name} ${blocked ? 'entsperren' : 'sperren'}`}
            disabled={busy}
            onClick={() => (blocked ? block.mutate({ id, blocked: false }) : setAsking('block'))}
          >
            {blocked ? 'Entsperren' : 'Sperren'}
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
      <ErrorNote error={reset.error ?? block.error} />
    </li>
  )
}
