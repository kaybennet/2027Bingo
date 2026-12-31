// Creates a fresh mock game, with voting open and no cards dealt, in its own DynamoDB table. The live game is never touched.
import { createApp } from './app.ts'
import { emptyGame, openGame } from './game.ts'
import { dynamoStore } from './store.ts'

// Fixed here, not read from a setting, because this script wipes the game in it.
const TABLE = 'bingo-2027-mock'
const PLAYERS = ['Host', 'Player 1', 'Player 2', 'Player 3']
const PASSWORD = 'password'
const PREDICTIONS = 26

const store = dynamoStore(TABLE)
const old = (await store.load()) ?? { state: emptyGame(), version: 0 }
if (!(await store.save({ state: emptyGame(), version: old.version + 1 }, old))) {
  throw new Error('Someone is playing the mock game right now. Try again.')
}
const game = openGame(store)
const app = createApp(game)

async function call(path: string, body: unknown) {
  const res = await app.request(`/api${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`${path}: ${await res.text()}`)
}

for (const name of PLAYERS) await call('/register', { name, password: PASSWORD })

// Written in one go, because the table only has a small fixed capacity. One yes each fills the
// board and leaves everyone but the last player something to vote on.
await game.change((state) => {
  const [first, last] = [state.users[0]?.id ?? 0, state.users.at(-1)?.id ?? 0]
  for (let i = 0; i < PREDICTIONS; i++) {
    const userId = state.users[i % state.users.length]?.id ?? 0
    state.predictions.push({
      id: state.nextPredictionId++,
      userId,
      text: `Card ${i}`,
      marks: {},
      votes: { [userId === last ? first : last]: true },
    })
  }
})

console.log(`Mock game ready. Log in as ${PLAYERS.join(', ')} with the password "${PASSWORD}".`)
