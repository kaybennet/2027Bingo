// Copies a game from the old SQLite database into the current store, which must still be empty.
import { DatabaseSync } from 'node:sqlite'
import { CARD_CELLS, type Phase } from '../shared/bingo.ts'
import { emptyGame, type StoredPrediction } from './game.ts'
import { storeFromEnv } from './store.ts'

const path = process.argv[2]
if (!path) {
  console.error('Usage: npm run import-sqlite -- <path to bingo.db>')
  process.exit(1)
}

const db = new DatabaseSync(path, { readOnly: true })
const all = <T>(sql: string) => db.prepare(sql).all() as T[]
const state = emptyGame()

// One transaction, so the copy is consistent even if the old server is still running.
db.exec('BEGIN')
state.phase = all<{ phase: Phase }>('SELECT phase FROM game')[0]?.phase ?? 'submit'
state.users = all<{
  id: number
  name: string
  password_hash: string
  is_host: number
  blocked?: number
}>('SELECT * FROM users ORDER BY id').map((u) => ({
  id: u.id,
  name: u.name,
  passwordHash: u.password_hash,
  isHost: u.is_host === 1,
  blocked: u.blocked === 1,
}))
const predictions = new Map<number, StoredPrediction>()
for (const p of all<{ id: number; user_id: number; text: string; called_at: number | null }>(
  'SELECT * FROM predictions ORDER BY id',
)) {
  predictions.set(p.id, {
    id: p.id,
    userId: p.user_id,
    text: p.text,
    calledAt: p.called_at,
    votes: {},
  })
}
for (const r of all<{ prediction_id: number; user_id: number; approve: number }>(
  'SELECT * FROM reviews',
)) {
  const prediction = predictions.get(r.prediction_id)
  if (prediction) prediction.votes[r.user_id] = r.approve === 1
}
state.predictions = [...predictions.values()]
for (const c of all<{ user_id: number; position: number; prediction_id: number }>(
  'SELECT * FROM card_cells',
)) {
  state.cards[c.user_id] ??= Array(CARD_CELLS).fill(null)
  ;(state.cards[c.user_id] as (number | null)[])[c.position] = c.prediction_id
}
for (const s of all<{ token_hash: string; user_id: number; expires_at: number }>(
  'SELECT * FROM sessions',
)) {
  state.sessions[s.token_hash] = { userId: s.user_id, expiresAt: s.expires_at }
}
db.exec('COMMIT')
db.close()

state.nextUserId = Math.max(0, ...state.users.map((u) => u.id)) + 1
state.nextPredictionId = Math.max(0, ...state.predictions.map((p) => p.id)) + 1

if (!(await storeFromEnv().save({ state, version: 1 }))) {
  console.error('There is already a game in the new store. Nothing was changed.')
  process.exit(1)
}
console.log(
  `Copied ${state.users.length} players, ${state.predictions.length} predictions and ${Object.keys(state.cards).length} cards.`,
)
