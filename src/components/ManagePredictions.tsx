import { useState } from 'react'
import { type ReviewItem, useRemovePrediction, useReviews } from '../api.ts'
import { Modal } from './Modal.tsx'
import { Button, Confirm, ErrorNote, Loaded, listClass } from './ui.tsx'

const score = (item: ReviewItem) => item.approvals - item.rejections

/** The host's list of every prediction and its votes, worst first, to weed them out. */
export function ManagePredictions({ onClose }: { onClose: () => void }) {
  const reviews = useReviews()
  return (
    <Modal title="Alle Vorhersagen" onClose={onClose}>
      <Loaded query={reviews}>
        {(items) =>
          items.length ? (
            <>
              <p className="mb-3 text-muted">Die schlechtesten Bewertungen stehen oben.</p>
              <ul className={listClass}>
                {items
                  .toSorted((a, b) => score(a) - score(b))
                  .map((item) => (
                    <PredictionRow key={item.id} item={item} />
                  ))}
              </ul>
            </>
          ) : (
            <p className="text-muted">Bisher gibt es keine Vorhersagen.</p>
          )
        }
      </Loaded>
    </Modal>
  )
}

/** Only filled in once there are votes, so that the ones with votes stand out. */
function Votes({ count, label, color }: { count: number; label: string; color: string }) {
  return (
    <span
      className={`rounded-lg px-2 font-semibold tabular-nums ${count ? `${color} text-paper` : 'bg-tile text-muted'}`}
    >
      {count} {label}
    </span>
  )
}

function PredictionRow({ item }: { item: ReviewItem }) {
  const [confirming, setConfirming] = useState(false)
  const remove = useRemovePrediction()
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 grow">
          <p className="wrap-anywhere font-medium">{item.text}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <Votes count={item.approvals} label="Ja" color="bg-good" />
            <Votes count={item.rejections} label="Nein" color="bg-bad" />
            <span className="wrap-anywhere text-muted">
              von {item.author}
              {score(item) > 0 && ', angenommen'}
            </span>
          </div>
        </div>
        {!confirming && (
          <Button
            variant="quiet"
            className="shrink-0 text-sm"
            aria-label={`„${item.text}“ löschen`}
            disabled={remove.isPending}
            onClick={() => setConfirming(true)}
          >
            Löschen
          </Button>
        )}
      </div>
      {confirming && (
        <Confirm
          action="Vorhersage löschen"
          onConfirm={() => {
            setConfirming(false)
            remove.mutate(item.id)
          }}
          onCancel={() => setConfirming(false)}
        >
          Sie wird für alle endgültig gelöscht.
        </Confirm>
      )}
      <ErrorNote error={remove.error} />
    </li>
  )
}
