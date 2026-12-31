import { useState } from 'react'
import { useBlockPlayer, useHostPlayers, useResetPassword } from '../api.ts'
import { RenameForm } from './RenameForm.tsx'
import { Button, Confirm, ErrorNote, Loaded, listClass } from './ui.tsx'

/** Shown after the deal: predictions are on cards by then, so players can be blocked but not removed. */
export function ManagePlayers() {
  const players = useHostPlayers()
  return (
    <details>
      <summary className="cursor-pointer py-2 font-semibold">Mitspielende verwalten</summary>
      <Loaded query={players}>
        {(list) =>
          list.length ? (
            <ul className={`mt-2 ${listClass}`}>
              {list.map((player) => (
                <PlayerRow key={player.id} player={player} />
              ))}
            </ul>
          ) : (
            <p className="text-muted">Bisher ist noch niemand sonst dabei.</p>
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
  const [asking, setAsking] = useState<'rename' | 'reset' | 'block' | null>(null)
  const reset = useResetPassword()
  const block = useBlockPlayer()
  const busy = reset.isPending || block.isPending

  function confirm() {
    if (asking === 'reset') reset.mutate(id)
    else block.mutate({ id, blocked: true })
    setAsking(null)
  }

  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-5">
        <p className="wrap-anywhere font-medium">
          {name}
          {blocked === 1 && <span className="text-muted"> (gesperrt)</span>}
        </p>
        {!asking && (
          <div className="flex flex-wrap gap-x-5 text-sm">
            <Button
              variant="quiet"
              aria-label={`${name} umbenennen`}
              disabled={busy}
              onClick={() => setAsking('rename')}
            >
              Umbenennen
            </Button>
            <Button
              variant="quiet"
              aria-label={`Neues Passwort für ${name}`}
              disabled={busy}
              onClick={() => {
                reset.reset()
                setAsking('reset')
              }}
            >
              Neues Passwort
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
      </div>
      {asking === 'rename' && <RenameForm id={id} name={name} onDone={() => setAsking(null)} />}
      {(asking === 'reset' || asking === 'block') && (
        <Confirm
          action={asking === 'reset' ? 'Neues Passwort erstellen' : `${name} sperren`}
          onConfirm={confirm}
          onCancel={() => setAsking(null)}
        >
          {asking === 'reset'
            ? 'Das alte Passwort gilt dann nicht mehr, und das Konto wird überall abgemeldet.'
            : 'Das Konto wird abgemeldet und ausgesperrt. Karte und Vorhersagen bleiben.'}
        </Confirm>
      )}
      {reset.data && (
        <p role="status" className="py-2">
          Neues Passwort: <strong className="select-all">{reset.data.password}</strong>
          <br />
          Schick es jetzt an {name}. Es wird nicht noch einmal angezeigt.
        </p>
      )}
      <ErrorNote error={reset.error ?? block.error} />
    </li>
  )
}
