import { useState } from 'react'
import { useRenamePlayer } from '../api.ts'
import { Button, ErrorNote, inputClass } from './ui.tsx'

/** Lets the host change a player's name. */
export function RenameForm({
  id,
  name: current,
  onDone,
}: {
  id: number
  name: string
  onDone: () => void
}) {
  const [name, setName] = useState(current)
  const rename = useRenamePlayer()
  return (
    <form
      className="space-y-3 py-2"
      onSubmit={(event) => {
        event.preventDefault()
        rename.mutate({ id, name }, { onSuccess: onDone })
      }}
    >
      <input
        // biome-ignore lint/a11y/noAutofocus: the host just pressed Rename on this player
        autoFocus
        aria-label={`Neuer Name für ${current}`}
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
        minLength={2}
        maxLength={20}
        required
        className={inputClass}
      />
      <p className="text-muted text-sm">
        Anmelden geht mit dem neuen und weiter mit dem ursprünglichen Namen.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={rename.isPending}>
          Speichern
        </Button>
        <Button variant="outline" onClick={onDone}>
          Abbrechen
        </Button>
      </div>
      <ErrorNote error={rename.error} />
    </form>
  )
}
