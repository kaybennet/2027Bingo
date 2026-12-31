// Creates a fresh mock game, with voting open and no cards dealt, in data/mock.db. The real database is never touched.
import { rmSync } from 'node:fs'
import { createApp } from './app.ts'
import { openDb } from './db.ts'

const PATH = 'data/mock.db'
const PLAYERS = ['Host', 'Player 1', 'Player 2', 'Player 3']
const PASSWORD = 'password'
const PREDICTIONS_EACH = 5

for (const suffix of ['', '-wal', '-shm']) rmSync(PATH + suffix, { force: true })
const db = openDb(PATH)
const app = createApp(db)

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

db.close()

console.log(`Mock game ready. Log in as ${PLAYERS.join(', ')} with the password "${PASSWORD}".`)
