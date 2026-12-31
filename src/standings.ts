import { compareScores, scoreCard } from '../shared/bingo.ts'
import type { CardsData } from './api.ts'

export const dateFormat = new Intl.DateTimeFormat('de', { day: 'numeric', month: 'short' })

/** Every card with its score, best first. */
export function standings({ cards, predictions }: CardsData) {
  const marks = new Map(predictions.map((p) => [p.id, p.marks]))
  return cards
    .map((card) => ({
      ...card,
      score: scoreCard(
        card.cells.map((id) =>
          id === null
            ? 'blank'
            : (marks.get(id)?.find((mark) => mark.userId === card.userId)?.at ?? null),
        ),
      ),
    }))
    .sort((a, b) => compareScores(a.score, b.score))
}
