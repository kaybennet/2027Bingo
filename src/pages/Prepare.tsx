import { type ReactNode, useState } from 'react'
import { CARD_CELLS, MAX_PREDICTIONS, scoreCard } from '../../shared/bingo.ts'
import { useReviews } from '../api.ts'
import { AddModal } from '../components/AddModal.tsx'
import { BingoCard } from '../components/BingoCard.tsx'
import { Players } from '../components/Players.tsx'
import { ReviewModal } from '../components/ReviewModal.tsx'
import { Button, Loaded } from '../components/ui.tsx'

const PLACEHOLDERS = Array.from({ length: CARD_CELLS }, (_, i) => ({
  id: i,
  text: `Vorhersage ${i + 1}`,
  called: false,
}))
const NO_SCORE = scoreCard(PLACEHOLDERS.map(() => null))

/** Until the cards are dealt: an example board, with buttons to predict and vote. */
export function Prepare({ open, isHost }: { open: boolean; isHost: boolean }) {
  const reviews = useReviews()
  const [modal, setModal] = useState<'add' | 'review' | null>(null)
  const close = () => setModal(null)
  return (
    <div className="grid items-start justify-center gap-12 lg:gap-16 lg:grid-cols-[minmax(0,max(28rem,calc(100dvh-15rem)))_minmax(18rem,24rem)]">
      <Loaded query={reviews}>
        {(items) => {
          const mine = items.filter((item) => item.mine === 1)
          const left = items.filter((item) => item.vote === null).length
          return (
            <section className="min-w-0">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h1 className="font-bold text-3xl leading-tight">Deine Karte</h1>
                  <p className="text-muted">Noch nicht ausgeteilt</p>
                </div>
                <div className="flex w-full gap-3 sm:w-auto">
                  {open && (
                    <Action
                      primary
                      label={`Vorhersage schreiben, ${mine.length} von ${MAX_PREDICTIONS}`}
                      count={`${mine.length}/${MAX_PREDICTIONS}`}
                      onClick={() => setModal('add')}
                      icon={<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" />}
                    >
                      Schreiben
                    </Action>
                  )}
                  <Action
                    // Voting is all that is left once submissions are closed.
                    primary={!open}
                    label={`Karten bewerten, ${left} offen`}
                    count={left ? String(left) : '✓'}
                    disabled={!items.length}
                    onClick={() => setModal('review')}
                    icon={
                      <path d="M8 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM3 16V5a2 2 0 0 1 2-2h10M10 14l2 2 4-4" />
                    }
                  >
                    Bewerten
                  </Action>
                </div>
              </div>
              <BingoCard
                placeholder
                label="Beispiel einer Bingokarte"
                score={NO_SCORE}
                cells={PLACEHOLDERS}
              />
              {open && modal === 'add' && <AddModal mine={mine} onClose={close} />}
              {modal === 'review' && <ReviewModal items={items} isHost={isHost} onClose={close} />}
            </section>
          )
        }}
      </Loaded>
      <Players open={open} isHost={isHost} />
    </div>
  )
}

function Action({
  primary,
  label,
  count,
  icon,
  disabled,
  onClick,
  children,
}: {
  primary: boolean
  label: string
  count: string
  icon: ReactNode
  disabled?: boolean
  onClick: () => void
  children: string
}) {
  return (
    <Button
      variant={primary ? 'solid' : 'outline'}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex flex-1 items-center justify-center gap-2 max-sm:px-2"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {icon}
      </svg>
      {children}
      <span className="font-normal text-sm tabular-nums">{count}</span>
    </Button>
  )
}
