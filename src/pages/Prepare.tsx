import { type FormEvent, useState } from 'react'
import { MAX_LENGTH, MAX_PREDICTIONS, YEAR } from '../../shared/bingo.ts'
import { useAddPrediction, useReviews } from '../api.ts'
import { Players } from '../components/Players.tsx'
import { Button, ErrorNote, inputClass, Loaded, PageTitle } from '../components/ui.tsx'
import { VoteList } from '../components/VoteList.tsx'

/** The whole site until the cards are dealt: predict, vote, and see who is in. */
export function Prepare({ open, isHost }: { open: boolean; isHost: boolean }) {
  const reviews = useReviews()
  return (
    <>
      <PageTitle title={`Was passiert ${YEAR}?`}>
        {open
          ? `Schreib bis zu ${MAX_PREDICTIONS} Vorhersagen auf, die klar eintreffen oder nicht.`
          : 'Das Einreichen ist beendet. Jetzt wird nur noch abgestimmt.'}
      </PageTitle>
      <div className="space-y-14">
        <Loaded query={reviews}>
          {(items) => {
            const left = MAX_PREDICTIONS - items.filter((item) => item.mine === 1).length
            return (
              <>
                {open &&
                  (left > 0 ? (
                    <AddForm left={left} />
                  ) : (
                    <p className="font-semibold">Alle {MAX_PREDICTIONS} sind drin.</p>
                  ))}
                <VoteList items={items} open={open} isHost={isHost} />
              </>
            )
          }}
        </Loaded>
        <Players open={open} isHost={isHost} />
      </div>
    </>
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
