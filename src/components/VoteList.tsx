import { useState } from 'react'
import { MAX_LENGTH } from '../../shared/bingo.ts'
import {
  type ReviewItem,
  useDeletePrediction,
  useEditPrediction,
  useRemovePrediction,
  useVote,
} from '../api.ts'
import { Button, Confirm, ErrorNote, inputClass, listClass } from './ui.tsx'

/** Every prediction, to vote on. Your own come first and can be changed while `open`. */
export function VoteList({
  items,
  open,
  isHost,
}: {
  items: ReviewItem[]
  open: boolean
  isHost: boolean
}) {
  const vote = useVote()
  const left = items.filter((item) => item.vote === null).length
  const sorted = items.toSorted((a, b) => b.mine - a.mine)

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-5">
        <h2 className="font-bold text-xl leading-tight">Was kommt ins Spiel?</h2>
        <p className="text-muted tabular-nums">
          {!items.length
            ? 'Bisher gibt es keine Vorhersagen.'
            : left
              ? `Noch ${left} von ${items.length} offen`
              : 'Du hast überall abgestimmt'}
        </p>
      </div>
      <ErrorNote error={vote.error} />
      <ul className={`sm:grid-cols-2 2xl:grid-cols-3 ${listClass}`}>
        {sorted.map((item) => {
          // Show the click at once instead of waiting for the server.
          const pending = vote.isPending && vote.variables.id === item.id
          return (
            <Item
              key={item.id}
              item={item}
              vote={pending ? Number(vote.variables.approve) : item.vote}
              onVote={(approve) => vote.mutate({ id: item.id, approve })}
              editable={open && item.mine === 1}
              isHost={isHost}
            />
          )
        })}
      </ul>
    </section>
  )
}

function Item({
  item,
  vote,
  onVote,
  editable,
  isHost,
}: {
  item: ReviewItem
  vote: number | null
  onVote: (approve: boolean) => void
  editable: boolean
  isHost: boolean
}) {
  const [mode, setMode] = useState<'edit' | 'remove' | null>(null)
  const remove = useRemovePrediction()
  const removeOwn = useDeletePrediction()
  const removal = editable ? removeOwn : remove

  if (editable && mode === 'edit') {
    return (
      <li className="py-4">
        <EditForm item={item} onDone={() => setMode(null)} />
      </li>
    )
  }
  return (
    <li className="flex flex-col py-3">
      <p className="wrap-anywhere grow font-medium text-lg leading-snug">{item.text}</p>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <p className="wrap-anywhere text-muted text-sm">
          von {item.mine === 1 ? 'dir' : item.author}
        </p>
        {mode === null && (editable || isHost) && (
          <div className="flex shrink-0 gap-4 text-sm">
            {editable && (
              <Button
                variant="quiet"
                aria-label={`Bearbeiten: ${item.text}`}
                onClick={() => setMode('edit')}
              >
                Bearbeiten
              </Button>
            )}
            <Button
              variant="quiet"
              aria-label={`Löschen: ${item.text}`}
              disabled={removal.isPending}
              onClick={() => setMode('remove')}
            >
              Löschen
            </Button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Thumb up count={item.approvals} item={item} pressed={vote === 1} onVote={onVote} />
        <Thumb
          up={false}
          count={item.rejections}
          item={item}
          pressed={vote === 0}
          onVote={onVote}
        />
      </div>
      {mode === 'remove' && (
        <Confirm
          action="Vorhersage löschen"
          onConfirm={() => {
            setMode(null)
            removal.mutate(item.id)
          }}
          onCancel={() => setMode(null)}
        >
          Sie wird für alle endgültig gelöscht.
        </Confirm>
      )}
      <ErrorNote error={removal.error} />
    </li>
  )
}

function EditForm({ item, onDone }: { item: ReviewItem; onDone: () => void }) {
  const [text, setText] = useState(item.text)
  const edit = useEditPrediction()
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        edit.mutate({ id: item.id, text }, { onSuccess: onDone })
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
      <p className="text-muted text-sm">Mit dem Ändern gehen die bisherigen Stimmen verloren.</p>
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

function Thumb({
  up,
  count,
  item,
  pressed,
  onVote,
}: {
  up: boolean
  count: number
  item: ReviewItem
  pressed: boolean
  onVote: (approve: boolean) => void
}) {
  const color = !pressed
    ? 'border-control hover:bg-line'
    : up
      ? 'border-green bg-green text-paper'
      : 'border-orange bg-orange text-paper'
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`${up ? 'Ja' : 'Nein'}, bisher ${count}: ${item.text}`}
      onClick={() => onVote(up)}
      className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-2 font-semibold tabular-nums transition-colors ${color}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={`size-5 ${up ? '' : '-scale-y-100'}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
      </svg>
      {up ? 'Ja' : 'Nein'}
      <span className="font-normal">{count}</span>
    </button>
  )
}
