import { expect, test } from 'vitest'
import { emptyGame, type GameState } from './game.ts'
import { changes, fromRows, GAME_ROW, type Row, toRows } from './rows.ts'

const player = (id: number) => ({
  id,
  name: `P${id}`,
  passwordHash: 'x',
  isHost: id === 1,
  blocked: false,
})
const prediction = (id: number, userId: number) => ({
  id,
  userId,
  text: `Idea ${id}`,
  marks: (id === 2 ? { 2: 5 } : {}) as Record<string, number>,
  votes: { 1: true, 2: false },
})
const game = (): GameState => ({
  ...emptyGame(),
  phase: 'play',
  nextUserId: 11,
  nextPredictionId: 11,
  users: [player(2), player(10)],
  predictions: [prediction(2, 2), prediction(10, 10)],
  sessions: { abc: { userId: 2, expiresAt: 9 }, def: { userId: 10, expiresAt: 9 } },
  failedLogins: { 10: { count: 3, until: 7 } },
  cards: { 2: [2, null, 10] },
})

test('a game survives being split into rows, whatever order they come back in', () => {
  const saved = { state: game(), version: 4 }
  const rows = toRows(saved)
  expect([...rows.keys()]).toEqual([
    'game',
    'player#2',
    'player#10',
    'prediction#2',
    'prediction#10',
    'card#2',
    'session#abc',
    'session#def',
  ])
  expect(fromRows(rows.get(GAME_ROW) as Row, [...rows.values()].reverse())).toEqual(saved)
})

test('only changed rows are written', () => {
  const before = toRows({ state: game(), version: 4 })
  const voted = game()
  Object.assign(voted.predictions[0]?.votes ?? {}, { 10: true })
  delete voted.sessions.abc
  const result = changes(before, toRows({ state: voted, version: 5 }))
  expect(result.puts.map((row) => row.id)).toEqual(['game', 'prediction#2'])
  expect(result).toMatchObject({ deletes: ['session#abc'], leftovers: [] })

  const removed = game()
  removed.users.pop()
  removed.predictions.pop()
  delete removed.sessions.def
  expect(changes(before, toRows({ state: removed, version: 5 }))).toMatchObject({
    deletes: ['player#10'],
    leftovers: ['prediction#10', 'session#def'],
  })
})
