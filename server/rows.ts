import type { GameState, Saved, StoredPrediction, StoredUser } from './game.ts'

/** A DynamoDB item. `playerId` marks rows that mean nothing once that player is gone. */
export type Row = { id: string; playerId?: number } & Record<string, unknown>

export const GAME_ROW = 'game'

type FailedLogins = GameState['failedLogins'][string]

/** One row for the game itself and one per player, prediction, card and login. */
export function toRows({ state, version }: Saved): Map<string, Row> {
  const rows: Row[] = [
    {
      id: GAME_ROW,
      version,
      phase: state.phase,
      nextUserId: state.nextUserId,
      nextPredictionId: state.nextPredictionId,
    },
    ...state.users.map(({ id, ...user }) => ({
      id: `player#${id}`,
      number: id,
      ...user,
      failedLogins: state.failedLogins[id] ?? null,
    })),
    ...state.predictions.map(({ id, userId, ...prediction }) => ({
      id: `prediction#${id}`,
      number: id,
      playerId: userId,
      ...prediction,
    })),
    ...Object.entries(state.cards).map(([userId, squares]) => ({
      id: `card#${userId}`,
      playerId: Number(userId),
      squares,
    })),
    ...Object.entries(state.sessions).map(([hash, { userId, expiresAt }]) => ({
      id: `session#${hash}`,
      playerId: userId,
      expiresAt,
    })),
  ]
  return new Map(rows.map((row) => [row.id, row]))
}

export function fromRows(game: Row, rows: Row[]): Saved {
  const state: GameState = {
    phase: game.phase as GameState['phase'],
    nextUserId: game.nextUserId as number,
    nextPredictionId: game.nextPredictionId as number,
    users: [],
    predictions: [],
    sessions: {},
    failedLogins: {},
    cards: {},
  }
  for (const { id, playerId, ...row } of rows) {
    const [kind, key = ''] = id.split('#')
    if (kind === 'player') {
      const { number, failedLogins, ...user } = row
      state.users.push({ id: number, ...user } as StoredUser)
      if (failedLogins) state.failedLogins[key] = failedLogins as FailedLogins
    } else if (kind === 'prediction') {
      const { number, ...prediction } = row
      state.predictions.push({ id: number, userId: playerId, ...prediction } as StoredPrediction)
    } else if (kind === 'card') {
      state.cards[key] = row.squares as (number | null)[]
    } else if (kind === 'session') {
      state.sessions[key] = { userId: playerId as number, expiresAt: row.expiresAt as number }
    }
  }
  // DynamoDB returns rows in no particular order.
  state.users.sort((a, b) => a.id - b.id)
  state.predictions.sort((a, b) => a.id - b.id)
  return { state, version: game.version as number }
}

/** What has to be written to get from one game to the next. */
export function changes(previous: Map<string, Row>, next: Map<string, Row>) {
  const puts = [...next.values()].filter(
    (row) => JSON.stringify(row) !== JSON.stringify(previous.get(row.id)),
  )
  const deletes: string[] = []
  /** Rows of removed players. They are ignored when loading, so they can go afterwards. */
  const leftovers: string[] = []
  for (const row of previous.values()) {
    if (next.has(row.id)) continue
    const orphaned = row.playerId !== undefined && !next.has(`player#${row.playerId}`)
    ;(orphaned ? leftovers : deletes).push(row.id)
  }
  return { puts, deletes, leftovers }
}
