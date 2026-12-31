import { type FormEvent, useState } from 'react'
import { MAX_LENGTH, MAX_PREDICTIONS } from '../../shared/bingo.ts'
import {
  type ReviewItem,
  useAddPrediction,
  useDeletePrediction,
  useEditPrediction,
} from '../api.ts'
import { Modal } from './Modal.tsx'
import { Button, Confirm, ErrorNote, inputClass, listClass } from './ui.tsx'

/** Write predictions, and change or delete your own. */
export function AddModal({ mine, onClose }: { mine: ReviewItem[]; onClose: () => void }) {
  return (
    <Modal title="Was passiert 2027?" onClose={onClose}>
      {mine.length < MAX_PREDICTIONS ? (
        <AddForm />
      ) : (
        <p>Alle {MAX_PREDICTIONS} sind drin. Lösch eine, um Platz für eine neue zu machen.</p>
      )}
      {mine.length > 0 && (
        <>
          <h3 className="mt-6 mb-2 text-muted tabular-nums">
            Deine Vorhersagen: {mine.length} von {MAX_PREDICTIONS}
          </h3>
          <ul className={listClass}>
            {mine.map((item) => (
              <Item key={item.id} item={item} />
            ))}
          </ul>
        </>
      )}
    </Modal>
  )
}

function AddForm() {
  const [text, setText] = useState('')
  const add = useAddPrediction()

  function submit(event: FormEvent) {
    event.preventDefault()
    add.mutate(text, { onSuccess: () => setText('') })
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <textarea
        data-autofocus
        aria-label="Neue Vorhersage"
        placeholder="Jemand aus der Gruppe lässt sich tätowieren"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
          e.preventDefault()
          e.currentTarget.form?.requestSubmit()
        }}
        rows={3}
        maxLength={MAX_LENGTH}
        minLength={3}
        required
        className={`resize-none py-3 text-xl ${inputClass}`}
      />
      <ErrorNote error={add.error} />
      <Button type="submit" disabled={add.isPending} className="min-h-14 w-full text-xl">
        Hinzufügen
      </Button>
    </form>
  )
}

function Item({ item }: { item: ReviewItem }) {
  const [mode, setMode] = useState<'edit' | 'remove' | null>(null)
  const [text, setText] = useState(item.text)
  const edit = useEditPrediction()
  const remove = useDeletePrediction()

  if (mode === 'edit') {
    return (
      <li className="py-3">
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            edit.mutate({ id: item.id, text }, { onSuccess: () => setMode(null) })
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
            Mit dem Ändern gehen die bisherigen Stimmen verloren.
          </p>
          <div className="flex gap-2">
            <Button type="submit" disabled={edit.isPending}>
              Speichern
            </Button>
            <Button variant="outline" onClick={() => setMode(null)}>
              Abbrechen
            </Button>
          </div>
          <ErrorNote error={edit.error} />
        </form>
      </li>
    )
  }
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center gap-x-4">
        <p className="wrap-anywhere min-w-40 flex-1 py-1 leading-snug">{item.text}</p>
        {mode === null && (
          <div className="ml-auto flex gap-4 text-sm">
            <Button
              variant="quiet"
              aria-label={`Bearbeiten: ${item.text}`}
              onClick={() => {
                setText(item.text)
                edit.reset()
                setMode('edit')
              }}
            >
              Bearbeiten
            </Button>
            <Button
              variant="quiet"
              aria-label={`Löschen: ${item.text}`}
              disabled={remove.isPending}
              onClick={() => setMode('remove')}
            >
              Löschen
            </Button>
          </div>
        )}
      </div>
      {mode === 'remove' && (
        <Confirm
          action="Vorhersage löschen"
          onConfirm={() => {
            setMode(null)
            remove.mutate(item.id)
          }}
          onCancel={() => setMode(null)}
        >
          Sie wird mit allen Stimmen endgültig gelöscht.
        </Confirm>
      )}
      <ErrorNote error={remove.error} />
    </li>
  )
}
