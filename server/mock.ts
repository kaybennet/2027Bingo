// Creates a fresh mock game, with voting open and no cards dealt, in its own DynamoDB table. The live game is never touched.
import { createApp } from './app.ts'
import { emptyGame, openGame } from './game.ts'
import { dynamoStore } from './store.ts'

// Fixed here, not read from a setting, because this script wipes the game in it.
const TABLE = 'bingo-2027-mock'
const PLAYERS = ['Host', 'Player 1', 'Player 2', 'Player 3']
const PASSWORD = 'password'
const PREDICTIONS_EACH = 3

const store = dynamoStore(TABLE)
const old = (await store.load()) ?? { state: emptyGame(), version: 0 }
if (!(await store.save({ state: emptyGame(), version: old.version + 1 }, old))) {
  throw new Error('Someone is playing the mock game right now. Try again.')
}
const app = createApp(openGame(store))

async function call(cookie: string, method: string, path: string, body?: unknown) {
  const res = await app.request(`/api${path}`, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`${method} ${path}: ${await res.text()}`)
  return res
}

const cookies: string[] = []
for (const name of PLAYERS) {
  const res = await call('', 'POST', '/register', { name, password: PASSWORD })
  cookies.push(res.headers.get('set-cookie')?.split(';')[0] ?? '')
}

for (let i = 0; i < PLAYERS.length * PREDICTIONS_EACH; i++) {
  const author = cookies[Math.floor(i / PREDICTIONS_EACH)] ?? ''
  await call(author, 'POST', '/predictions', { text: `Card ${i}` })
}

console.log(`Mock game ready. Log in as ${PLAYERS.join(', ')} with the password "${PASSWORD}".`)
