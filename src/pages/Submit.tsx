import { type FormEvent, useState } from 'react'
import { MAX_LENGTH, MAX_PREDICTIONS, YEAR } from '../../shared/bingo.ts'
import {
  useAddPrediction,
  useDeletePrediction,
  useEditPrediction,
  useMyPredictions,
} from '../api.ts'
import { Button, ErrorNote, inputClass, Loaded, listClass, PageTitle } from '../components/ui.tsx'

export function Submit({ open }: { open: boolean }) {
  const mine = useMyPredictions()
  return (
    <section>
      <PageTitle title={`Was passiert ${YEAR}?`}>
        {open
          ? `Schreib bis zu ${MAX_PREDICTIONS} Vorhersagen auf, die klar eintreffen oder nicht. Alle sehen, was von dir kommt.`
          : 'Das Einreichen ist beendet. Das sind deine Vorhersagen.'}
      </PageTitle>
      <Loaded query={mine}>
        {(predictions) => (
          <>
            {!open ? (
              !predictions.length && <p>Du hast keine eingereicht.</p>
            ) : predictions.length < MAX_PREDICTIONS ? (
              <AddForm left={MAX_PREDICTIONS - predictions.length} />
            ) : (
              <p className="font-semibold">Alle {MAX_PREDICTIONS} sind drin.</p>
            )}
            {predictions.length > 0 && (
              <ol className={`mt-8 ${listClass}`}>
                {predictions.map((p, i) => (
                  <Row key={p.id} id={p.id} text={p.text} number={i + 1} open={open} />
                ))}
              </ol>
            )}
          </>
        )}
      </Loaded>
    </section>
  )
}

function AddForm({ left }: { left: number }) {
  const [text, setText] = useState('')
  const add = useAddPrediction()

  function submit(event: FormEvent) {
    event.preventDefault()
    add.mutate(text, { onSuccess: () => setText('') })
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="prediction" className="block font-semibold">
        Neue Vorhersage
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="prediction"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_LENGTH}
          minLength={3}
          required
          autoComplete="off"
          placeholder="Jemand aus der Gruppe lässt sich tätowieren"
          aria-describedby="prediction-hint"
          className={inputClass}
        />
        <Button type="submit" disabled={add.isPending} className="shrink-0">
          Hinzufügen
        </Button>
      </div>
      <p
        id="prediction-hint"
        className="flex justify-between gap-4 text-muted text-sm tabular-nums"
      >
        <span>{left === 1 ? 'Noch 1 möglich' : `Noch ${left} möglich`}</span>
        <span>
          {text.length}/{MAX_LENGTH}
        </span>
      </p>
      <ErrorNote error={add.error} />
    </form>
  )
}

function Row({
  id,
  text,
  number,
  open,
}: {
  id: number
  text: string
  number: number
  open: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const edit = useEditPrediction()
  const remove = useDeletePrediction()

  return (
    <li className="py-2">
      <div className="flex items-baseline gap-4">
        <span aria-hidden="true" className="w-5 shrink-0 text-muted tabular-nums">
          {number}
        </span>
        {!open || draft === null ? (
          <div className="flex min-w-0 grow flex-wrap items-center justify-between gap-x-3">
            <span className="wrap-anywhere min-w-0 font-medium leading-snug">{text}</span>
            <span hidden={!open} className="ml-auto flex shrink-0 gap-4 text-sm [&[hidden]]:hidden">
              <Button
                variant="quiet"
                aria-label={`Bearbeiten: ${text}`}
                onClick={() => setDraft(text)}
              >
                Bearbeiten
              </Button>
              <Button
                variant="quiet"
                aria-label={`Löschen: ${text}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(id)}
              >
                Löschen
              </Button>
            </span>
          </div>
        ) : (
          <form
            className="grow space-y-2"
            onSubmit={(event) => {
              event.preventDefault()
              edit.mutate({ id, text: draft }, { onSuccess: () => setDraft(null) })
            }}
          >
            <input
              // biome-ignore lint/a11y/noAutofocus: the person just pressed Edit on this row
              autoFocus
              aria-label="Vorhersage bearbeiten"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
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
              <Button
                variant="outline"
                onClick={() => {
                  setDraft(null)
                  edit.reset()
                }}
              >
                Abbrechen
              </Button>
            </div>
          </form>
        )}
      </div>
      <ErrorNote error={edit.error ?? remove.error} />
    </li>
  )
}
