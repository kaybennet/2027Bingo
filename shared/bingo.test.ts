import { expect, test } from 'vitest'
import { compareScores, LINES, scoreCard } from './bingo.ts'

const card = (called: Record<number, number>) =>
  Array.from({ length: 25 }, (_, i) => called[i] ?? null)

test('there are 12 distinct lines of 5', () => {
  expect(new Set(LINES.map((l) => [...l].sort((a, b) => a - b).join())).size).toBe(12)
  expect(LINES.every((l) => new Set(l).size === 5)).toBe(true)
})

test('four in a row is not a bingo, five is', () => {
  expect(scoreCard(card({ 0: 1, 1: 1, 2: 1, 3: 1 })).firstBingoAt).toBeNull()
  expect(scoreCard(card({ 0: 1, 1: 9, 2: 3, 3: 4, 4: 5 }))).toMatchObject({
    hits: 5,
    firstBingoAt: 9,
  })
})

test('columns and both diagonals count', () => {
  for (const cells of [
    [2, 7, 12, 17, 22],
    [0, 6, 12, 18, 24],
    [4, 8, 12, 16, 20],
  ]) {
    expect(scoreCard(card(Object.fromEntries(cells.map((c) => [c, 1])))).lines).toHaveLength(1)
  }
})

test('earliest bingo wins, then squares hit', () => {
  const early = scoreCard(card({ 0: 1, 1: 1, 2: 1, 3: 1, 4: 1 }))
  const late = scoreCard(card({ 0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 9: 2 }))
  const none = scoreCard(card({ 0: 1 }))
  const empty = scoreCard(card({}))
  expect([empty, late, none, early].sort(compareScores)).toEqual([early, late, none, empty])
})
