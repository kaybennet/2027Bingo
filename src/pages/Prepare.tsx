import { useState } from 'react'
import { MAX_PREDICTIONS } from '../../shared/bingo.ts'
import { useReviews } from '../api.ts'
import { AddModal } from '../components/AddModal.tsx'
import { Players } from '../components/Players.tsx'
import { ReviewModal } from '../components/ReviewModal.tsx'
import { Loaded } from '../components/ui.tsx'

/** The start page until the cards are dealt: two things to do, each in its own window, and who is in. */
export function Prepare({ open, isHost }: { open: boolean; isHost: boolean }) {
  const reviews = useReviews()
  const [modal, setModal] = useState<'add' | 'review' | null>(null)
  const close = () => setModal(null)
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Loaded query={reviews}>
        {(items) => {
          const mine = items.filter((item) => item.mine === 1)
          const left = items.filter((item) => item.vote === null).length
          return (
            <>
              <div className="grid gap-3">
                {open && (
                  <Tile
                    primary
                    title={
                      mine.length < MAX_PREDICTIONS ? 'Vorhersage hinzufügen' : 'Deine Vorhersagen'
                    }
                    detail={`${mine.length} von ${MAX_PREDICTIONS}`}
                    onClick={() => setModal('add')}
                  />
                )}
                <Tile
                  // Voting is all that is left once submissions are closed.
                  primary={!open}
                  title="Karten bewerten"
                  detail={
                    !items.length ? 'Noch keine da' : left ? `${left} offen` : 'Alles bewertet'
                  }
                  disabled={!items.length}
                  onClick={() => setModal('review')}
                />
              </div>
              {open && modal === 'add' && <AddModal mine={mine} onClose={close} />}
              {modal === 'review' && <ReviewModal items={items} isHost={isHost} onClose={close} />}
            </>
          )
        }}
      </Loaded>
      <Players open={open} isHost={isHost} />
    </div>
  )
}

function Tile({
  title,
  detail,
  primary,
  disabled,
  onClick,
}: {
  title: string
  detail: string
  primary: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center justify-between gap-4 rounded-xl px-5 text-left transition-colors disabled:opacity-50 ${
        primary
          ? 'min-h-28 bg-yellow text-paper hover:bg-yellow/85 sm:px-8'
          : 'min-h-14 border border-control hover:bg-surface sm:px-8'
      }`}
    >
      <span
        className={`leading-tight ${primary ? 'font-bold text-3xl sm:text-4xl' : 'font-semibold text-lg'}`}
      >
        {title}
      </span>
      <span className={`shrink-0 tabular-nums ${primary ? 'sm:text-xl' : 'text-muted'}`}>
        {detail}
      </span>
    </button>
  )
}
