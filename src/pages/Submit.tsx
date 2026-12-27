import { type FormEvent, useState } from 'react'
import { MAX_LENGTH, MAX_PREDICTIONS, YEAR } from '../../shared/bingo.ts'
import {
  useAddPrediction,
  useDeletePrediction,
  useEditPrediction,
  useMyPredictions,
} from '../api.ts'
import { Button, ErrorNote, inputClass, Loaded, PageTitle } from '../components/ui.tsx'

export function Submit({ open }: { open: boolean }) {
  const mine = useMyPredictions()
  return (
    <section>
      <PageTitle title={`What happens in ${YEAR}?`}>
        {open
          ? 'Write things that will clearly either happen or not. Your friends vote on them without seeing who wrote what.'
          : 'Submissions are closed. These are the predictions you sent in.'}
      </PageTitle>
      <Loaded query={mine}>
        {(predictions) => (
          <>
            {!open ? (
              !predictions.length && <p>You didn’t send in any.</p>
            ) : predictions.length < MAX_PREDICTIONS ? (
              <AddForm left={MAX_PREDICTIONS - predictions.length} />
            ) : (
              <p className="font-semibold">
                All {MAX_PREDICTIONS} are in. You can still edit them until submissions close.
                Editing one clears its votes.
              </p>
            )}
            <ol className="mt-8 space-y-2">
              {predictions.map((p, i) => (
                <Row key={p.id} id={p.id} text={p.text} number={i + 1} open={open} />
              ))}
            </ol>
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
        New prediction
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
          placeholder="Someone in the group gets a tattoo"
          aria-describedby="prediction-hint"
          className={inputClass}
        />
        <Button type="submit" disabled={add.isPending} className="shrink-0">
          Add prediction
        </Button>
      </div>
      <p
        id="prediction-hint"
        className="flex justify-between gap-4 text-muted text-sm tabular-nums"
      >
        <span>{left} left</span>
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
    <li className="rounded-lg border-2 border-tint bg-surface p-3">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full border-[3px] border-fill font-bold text-ink-deep tabular-nums"
        >
          {number}
        </span>
        {!open || draft === null ? (
          <div className="flex min-w-0 grow flex-wrap items-center justify-between gap-x-3">
            <span className="wrap-anywhere min-w-0 font-medium text-lg leading-snug">{text}</span>
            <span hidden={!open} className="ml-auto flex shrink-0 [&[hidden]]:hidden">
              <Button
                variant="quiet"
                className="px-2"
                aria-label={`Edit: ${text}`}
                onClick={() => setDraft(text)}
              >
                Edit
              </Button>
              <Button
                variant="quiet"
                className="px-2"
                aria-label={`Delete: ${text}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(id)}
              >
                Delete
              </Button>
            </span>
          </div>
        ) : (
          <form
            className="flex grow flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault()
              edit.mutate({ id, text: draft }, { onSuccess: () => setDraft(null) })
            }}
          >
            <input
              // biome-ignore lint/a11y/noAutofocus: the person just pressed Edit on this row
              autoFocus
              aria-label="Edit prediction"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={MAX_LENGTH}
              minLength={3}
              required
              className={inputClass}
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={edit.isPending}>
                Save
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setDraft(null)
                  edit.reset()
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
      <ErrorNote error={edit.error ?? remove.error} />
    </li>
  )
}
