import { type ReactNode, useState } from 'react'
import { CARD_CELLS, MAX_PREDICTIONS, scoreCard } from '../../shared/bingo.ts'
import { useReviews } from '../api.ts'
import { AddModal } from '../components/AddModal.tsx'
import { BingoCard } from '../components/BingoCard.tsx'
import { ManagePredictions } from '../components/ManagePredictions.tsx'
import { Players } from '../components/Players.tsx'
import { ReviewModal } from '../components/ReviewModal.tsx'
import { Button, Icon, Loaded, PENCIL } from '../components/ui.tsx'

const PLACEHOLDERS = Array.from({ length: CARD_CELLS }, (_, i) => ({
  id: i,
  text: `Vorhersage ${i + 1}`,
  called: false,
}))
const NO_SCORE = scoreCard(PLACEHOLDERS.map(() => null))

/** Until the cards are dealt: an example board, with buttons to predict and vote. */
export function Prepare({ open, isHost }: { open: boolean; isHost: boolean }) {
  const reviews = useReviews()
  const [modal, setModal] = useState<'add' | 'review' | 'manage' | null>(null)
  const close = () => setModal(null)
  return (
    <div className="grid grid-cols-1 items-start justify-center gap-12 lg:gap-16 lg:grid-cols-[minmax(0,max(28rem,calc(100dvh-15rem)))_minmax(18rem,24rem)]">
      <Loaded query={reviews}>
        {(items) => {
          const mine = items.filter((item) => item.mine === 1)
          const others = items.filter((item) => item.mine === 0)
          const left = others.filter((item) => item.vote === null).length
          return (
            <section className="min-w-0">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-bold text-3xl leading-tight">Deine Karte</h1>
                <div className="flex w-full gap-2 sm:w-auto sm:gap-3">
                  {open && (
                    <Action
                      primary
                      label={`Vorhersage schreiben, ${mine.length} von ${MAX_PREDICTIONS}`}
                      count={`${mine.length}/${MAX_PREDICTIONS}`}
                      onClick={() => setModal('add')}
                      icon={<path d={PENCIL} />}
                    >
                      Schreiben
                    </Action>
                  )}
                  <Action
                    // Voting is all that is left once submissions are closed.
                    primary={!open}
                    label={`Karten bewerten, ${left} offen`}
                    count={left ? String(left) : '✓'}
                    disabled={!others.length}
                    onClick={() => setModal('review')}
                    icon={
                      <path d="M8 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM3 16V5a2 2 0 0 1 2-2h10M10 14l2 2 4-4" />
                    }
                  >
                    Bewerten
                  </Action>
                  {isHost && (
                    <Button
                      variant="soft"
                      aria-label="Alle Vorhersagen verwalten"
                      title="Alle Vorhersagen"
                      onClick={() => setModal('manage')}
                      className="grid w-11 shrink-0 place-items-center px-0!"
                    >
                      <Icon>
                        <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
                      </Icon>
                    </Button>
                  )}
                </div>
              </div>
              <BingoCard label="Beispiel einer Bingokarte" score={NO_SCORE} cells={PLACEHOLDERS} />
              {open && modal === 'add' && <AddModal mine={mine} onClose={close} />}
              {modal === 'review' && <ReviewModal items={others} isHost={isHost} onClose={close} />}
              {isHost && modal === 'manage' && <ManagePredictions onClose={close} />}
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
      variant={primary ? 'solid' : 'soft'}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex flex-1 items-center justify-center gap-2 max-sm:px-2"
    >
      {/* Narrow phones need the room for the words. */}
      <Icon className="max-[26rem]:hidden">{icon}</Icon>
      {children}
      <span className="font-normal text-sm tabular-nums">{count}</span>
    </Button>
  )
}
