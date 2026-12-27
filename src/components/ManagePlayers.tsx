import { useState } from 'react'
import { useBlockPlayer, useHostPlayers, useRemovePlayer, useResetPassword } from '../api.ts'
import { Button, ErrorNote, Loaded } from './ui.tsx'

/** Before the deal players can be removed; afterwards their predictions are on cards, so only blocked. */
export function ManagePlayers({ dealt }: { dealt: boolean }) {
  const players = useHostPlayers()
  return (
    <details className="rounded-lg bg-tint p-5">
      <summary className="cursor-pointer font-bold text-ink-deep text-xl">Manage players</summary>
      <Loaded query={players}>
        {(list) =>
          list.length ? (
            <ul className="mt-2 divide-y-2 divide-paper">
              {list.map((player) => (
                <PlayerRow key={player.id} player={player} dealt={dealt} />
              ))}
            </ul>
          ) : (
            <p className="mt-2">Nobody else has joined yet.</p>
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
  const expelLabel = dealt ? 'Block' : 'Remove'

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
        {blocked === 1 && <span className="font-normal"> (blocked)</span>}
      </p>
      {asking ? (
        <>
          <p>
            {asking === 'reset'
              ? 'This gives them a new password and logs them out everywhere.'
              : dealt
                ? 'This logs them out and keeps them out. Their card and predictions stay.'
                : 'This deletes their account, predictions and votes for good.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={confirm}>
              {asking === 'reset' ? 'Reset password' : `${expelLabel} ${name}`}
            </Button>
            <Button variant="outline" onClick={() => setAsking(null)}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-x-5">
          <Button
            variant="quiet"
            aria-label={`Reset password for ${name}`}
            disabled={busy}
            onClick={() => {
              reset.reset()
              setAsking('reset')
            }}
          >
            Reset password
          </Button>
          <Button
            variant="quiet"
            aria-label={`${blocked ? 'Unblock' : expelLabel} ${name}`}
            disabled={busy}
            onClick={() => (blocked ? block.mutate({ id, blocked: false }) : setAsking('expel'))}
          >
            {blocked ? 'Unblock' : expelLabel}
          </Button>
        </div>
      )}
      {reset.data && (
        <p role="status">
          New password: <strong className="select-all">{reset.data.password}</strong>
          <br />
          Send it to {name} now. It won’t be shown again.
        </p>
      )}
      <ErrorNote error={reset.error ?? remove.error ?? block.error} />
    </li>
  )
}
