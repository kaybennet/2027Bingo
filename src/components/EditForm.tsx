import { useState } from 'react'
import { MAX_LENGTH } from '../../shared/bingo.ts'
import { useEditPrediction, useRewordPrediction } from '../api.ts'
import { Button, ErrorNote, inputClass } from './ui.tsx'

/** Changes a prediction's text: your own, or anyone's with `asHost`, which keeps the votes. */
export function EditForm({
  id,
  text: current,
  asHost = false,
  onDone,
}: {
  id: number
  text: string
  asHost?: boolean
  onDone: () => void
}) {
  const [text, setText] = useState(current)
  const own = useEditPrediction()
  const reword = useRewordPrediction()
  const edit = asHost ? reword : own
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        edit.mutate({ id, text }, { onSuccess: onDone })
      }}
    >
      <input
        // biome-ignore lint/a11y/noAutofocus: the person just pressed Edit on this entry
        autoFocus
        aria-label="Vorhersage bearbeiten"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={MAX_LENGTH}
        minLength={3}
        required
        className={inputClass}
      />
      <p className="text-muted text-sm">
        {asHost
          ? 'Der neue Text gilt für alle. Die Stimmen bleiben.'
          : 'Mit dem Ändern gehen die bisherigen Stimmen verloren.'}
      </p>
      <div className="flex gap-2">
        <Button type="submit" disabled={edit.isPending}>
          Speichern
        </Button>
        <Button variant="outline" onClick={onDone}>
          Abbrechen
        </Button>
      </div>
      <ErrorNote error={edit.error} />
    </form>
  )
}
