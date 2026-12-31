import type { Phase } from '../shared/bingo.ts'

export type StoredUser = {
  id: number
  /** The name they signed up with. It never changes, so it always works for logging in. */
  name: string
  /** What the host renamed them to, shown everywhere instead of `name`. */
  alias?: string
  passwordHash: string
  isHost: boolean
  blocked: boolean
}

export type StoredPrediction = {
  id: number
  userId: number
  text: string
  /** User id to when that player marked it as come true. Everyone marks for themselves. */
  marks: Record<string, number>
  /** User id to thumbs up (true) or down (false). */
  votes: Record<string, boolean>
}

export type GameState = {
  phase: Phase
  nextUserId: number
  nextPredictionId: number
  users: StoredUser[]
  predictions: StoredPrediction[]
  /** Token hash to session. */
  sessions: Record<string, { userId: number; expiresAt: number }>
  /** User id to recent wrong passwords. */
  failedLogins: Record<string, { count: number; until: number }>
  /** User id to squares; null is a blank square. Empty until the cards are dealt. */
  cards: Record<string, (number | null)[]>
}

export type Saved = { state: GameState; version: number }

/** Where the game is kept. It is small enough to load as a whole. */
export type Store = {
  /** With `fresh`, everything is read again even if the version looks familiar. */
  load(fresh?: boolean): Promise<Saved | null>
  /**
   * Saves only if the stored version is still `version - 1`; returns whether it did.
   * `previous` is the loaded game this one was made from, so that only differences are written.
   */
  save(saved: Saved, previous: Saved): Promise<boolean>
}

export const emptyGame = (): GameState => ({
  phase: 'submit',
  nextUserId: 1,
  nextPredictionId: 1,
  users: [],
  predictions: [],
  sessions: {},
  failedLogins: {},
  cards: {},
})

/** A prediction is approved once it has more thumbs up than down. */
export function tally(prediction: StoredPrediction) {
  const votes = Object.values(prediction.votes)
  const approvals = votes.filter(Boolean).length
  const rejections = votes.length - approvals
  return { approvals, rejections, approved: approvals > rejections }
}

/** Games saved before players had their own marks: one date counted for every card with the prediction. */
function oldMarks(state: GameState, prediction: StoredPrediction): Record<string, number> {
  const old = prediction as StoredPrediction & { calledAt?: number | null }
  const calledAt = old.calledAt ?? null
  delete old.calledAt
  if (calledAt === null) return {}
  return Object.fromEntries(
    Object.entries(state.cards)
      .filter(([, cells]) => cells.includes(prediction.id))
      .map(([userId]) => [userId, calledAt]),
  )
}

const MAX_ATTEMPTS = 8

export type Game = ReturnType<typeof openGame>

/** On Vercel several copies of the server can run side by side, so the store has the last word. */
export function openGame(store: Store) {
  // Changes made by this copy wait for each other instead of colliding.
  let queue: Promise<unknown> = Promise.resolve()

  async function load(fresh?: boolean): Promise<Saved> {
    const saved = (await store.load(fresh)) ?? { state: emptyGame(), version: 0 }
    const { state } = saved
    // Traces of removed players may still be stored. Ids are never reused, so they stay harmless.
    const players = new Set(state.users.map((u) => String(u.id)))
    state.predictions = state.predictions.filter((p) => players.has(String(p.userId)))
    for (const { userId, votes } of state.predictions) {
      // Players could once vote on their own predictions; those votes no longer count.
      delete votes[userId]
      for (const voter of Object.keys(votes)) if (!players.has(voter)) delete votes[voter]
    }
    for (const prediction of state.predictions) prediction.marks ??= oldMarks(state, prediction)
    return saved
  }

  async function attempt<T>(fn: (state: GameState) => T): Promise<T> {
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      const previous = await load(true)
      const state = structuredClone(previous.state)
      const result = fn(state)
      if (await store.save({ state, version: previous.version + 1 }, previous)) return result
      // Another server saved first: start again from its version.
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 50 * (i + 1)))
    }
    throw new Error('The game kept changing while saving.')
  }

  return {
    read: async (): Promise<GameState> => (await load()).state,
    /** Applies all of `fn` or, if it throws, nothing. It may run more than once. */
    change<T>(fn: (state: GameState) => T): Promise<T> {
      const result = queue.then(() => attempt(fn))
      queue = result.catch(() => {})
      return result
    },
  }
}

export function endSessions(state: GameState, userId: number) {
  for (const [hash, session] of Object.entries(state.sessions)) {
    if (session.userId === userId) delete state.sessions[hash]
  }
}

export const shownName = (user: StoredUser) => user.alias ?? user.name

/** Finds a player by either name. No two players share any, see `requireFreeName`. */
export const findByName = (users: StoredUser[], name: string) =>
  users.find((u) => sameText(u.name, name) || sameText(shownName(u), name))

/** Names and predictions count as the same when only upper and lower case differ. */
export const sameText = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
