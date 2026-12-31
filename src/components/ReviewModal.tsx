import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { type ReviewItem, useRemovePrediction, useVote } from '../api.ts'
import { EditForm } from './EditForm.tsx'
import { Modal } from './Modal.tsx'
import { Button, Confirm, ErrorNote } from './ui.tsx'

/** How far a card must be dragged to count as a vote. */
const SWIPE = 90
const FLY_MS = 200

const openIds = (items: ReviewItem[]) => {
  const open = items.filter((item) => item.vote === null)
  return (open.length ? open : items).map((item) => item.id)
}

/** Flashcards: right is yes, left is no. Goes through the open ones, or all if none are open. */
export function ReviewModal({
  items,
  isHost,
  onClose,
}: {
  items: ReviewItem[]
  isHost: boolean
  onClose: () => void
}) {
  // Fixed while open, so that cards don't jump around as votes come in.
  const [ids, setIds] = useState(() => openIds(items))
  const [position, setPosition] = useState(0)
  const [flying, setFlying] = useState<boolean | null>(null)
  const [drag, setDrag] = useState(0)
  const [mode, setMode] = useState<'edit' | 'remove' | null>(null)
  const [voteError, setVoteError] = useState<Error | null>(null)
  const start = useRef<number | null>(null)
  const vote = useVote()
  const remove = useRemovePrediction()

  // Predictions can be deleted by others in the meantime.
  const deck = ids.map((id) => items.find((item) => item.id === id))
  const at = deck.findIndex((item, i) => i >= position && item)
  const card = deck[at]
  const next = card && deck.find((item, i) => i > at && item)
  const before = deck.findLastIndex((item, i) => i < (card ? at : deck.length) && item)

  function decide(approve: boolean) {
    if (!card || flying !== null || mode) return
    setVoteError(null)
    // The error is kept here because the next vote would reset the mutation's own.
    vote.mutateAsync({ id: card.id, approve }).catch(setVoteError)
    setFlying(approve)
    setTimeout(() => {
      setPosition(at + 1)
      setFlying(null)
      setDrag(0)
    }, FLY_MS)
  }

  const decideRef = useRef(decide)
  decideRef.current = decide
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return
      if (event.key === 'ArrowRight') decideRef.current(true)
      if (event.key === 'ArrowLeft') decideRef.current(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const release = () => {
    if (start.current === null) return
    start.current = null
    if (Math.abs(drag) >= SWIPE) decide(drag > 0)
    else setDrag(0)
  }
  const swipe = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (flying !== null || mode || event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      start.current = event.clientX
    },
    onPointerMove: (event: PointerEvent) => {
      if (start.current !== null) setDrag(event.clientX - start.current)
    },
    onPointerUp: release,
    onPointerCancel: () => {
      start.current = null
      setDrag(0)
    },
  }

  const offset = flying === null ? drag : flying ? 700 : -700
  const leaning = offset === 0 ? null : offset > 0

  return (
    <Modal title="Kommt das ins Spiel?" onClose={onClose}>
      {card ? (
        <>
          <div className="flex min-h-11 items-center justify-between gap-4 text-muted">
            <span className="tabular-nums">
              {at + 1} von {ids.length}
            </span>
            <span className="flex gap-4 text-sm">
              {isHost && !mode && (
                <>
                  <Button variant="quiet" onClick={() => setMode('edit')}>
                    Bearbeiten
                  </Button>
                  <Button variant="quiet" onClick={() => setMode('remove')}>
                    Löschen
                  </Button>
                </>
              )}
              {before >= 0 && !mode && (
                <Button variant="quiet" onClick={() => setPosition(before)}>
                  Zurück
                </Button>
              )}
            </span>
          </div>
          <div className="relative my-3 grid min-h-64 grow">
            {next && (
              <div
                aria-hidden="true"
                className="absolute inset-x-3 top-3 -bottom-2 rounded-2xl border border-line bg-surface/60"
              />
            )}
            <article
              key={card.id}
              aria-live="polite"
              {...swipe}
              style={{
                transform: `translateX(${offset}px) rotate(${offset / 25}deg)`,
                transition: start.current === null ? `transform ${FLY_MS}ms ease-out` : 'none',
              }}
              className={`relative grid cursor-grab touch-none select-none content-center gap-4 rounded-2xl border-4 bg-surface p-6 text-center active:cursor-grabbing ${
                leaning === null ? 'border-line' : leaning ? 'border-yes' : 'border-no'
              }`}
            >
              <p lang="de" className="wrap-anywhere hyphens-auto font-bold text-3xl leading-snug">
                {card.text}
              </p>
              <p className="wrap-anywhere text-muted">
                von {card.author}
                {card.vote !== null && `, deine Stimme: ${card.vote ? 'Ja' : 'Nein'}`}
              </p>
            </article>
          </div>
          <ErrorNote error={voteError ?? remove.error} />
          {mode === 'edit' ? (
            <EditForm asHost id={card.id} text={card.text} onDone={() => setMode(null)} />
          ) : mode === 'remove' ? (
            <Confirm
              action="Vorhersage löschen"
              onConfirm={() => {
                setMode(null)
                remove.mutate(card.id)
              }}
              onCancel={() => setMode(null)}
            >
              Sie wird für alle endgültig gelöscht.
            </Confirm>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => decide(false)}
                className="min-h-16 rounded-xl bg-no font-bold text-2xl text-paper transition duration-200 hover:brightness-110 active:scale-[0.98]"
              >
                <span aria-hidden="true">← </span>Nein
              </button>
              <button
                type="button"
                data-autofocus
                onClick={() => decide(true)}
                className="min-h-16 rounded-xl bg-yes font-bold text-2xl text-paper transition duration-200 hover:brightness-110 active:scale-[0.98]"
              >
                Ja<span aria-hidden="true"> →</span>
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="grid grow content-center gap-4 text-center">
          <p className="font-bold text-3xl">Fertig!</p>
          <p className="text-muted">Bis zum Austeilen kannst du deine Stimmen noch ändern.</p>
          <ErrorNote error={voteError} />
          <Button className="min-h-14 text-xl" onClick={onClose}>
            Schließen
          </Button>
          {items.length > 0 && (
            <Button
              variant="quiet"
              onClick={() => {
                setIds(items.map((item) => item.id))
                setPosition(0)
              }}
            >
              Alle noch einmal ansehen
            </Button>
          )}
        </div>
      )}
    </Modal>
  )
}
