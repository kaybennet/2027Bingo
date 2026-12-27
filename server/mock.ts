// Creates a fresh, already dealt mock game in data/mock.db. The real database is never touched.
import { rmSync } from 'node:fs'
import { MAX_PREDICTIONS } from '../shared/bingo.ts'
import { createApp } from './app.ts'
import { openDb } from './db.ts'

const PATH = 'data/mock.db'
const PLAYERS = ['Host', 'Player 1', 'Player 2', 'Player 3']
const PASSWORD = 'password'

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
const host = cookies[0] ?? ''

for (let i = 0; i < PLAYERS.length * MAX_PREDICTIONS; i++) {
  const author = cookies[Math.floor(i / MAX_PREDICTIONS)] ?? ''
  await call(author, 'POST', '/predictions', { text: `Card ${i}` })
}

await call(host, 'POST', '/host/phase', { phase: 'review' })
for (const cookie of cookies) {
  const reviews = (await (await call(cookie, 'GET', '/reviews')).json()) as { id: number }[]
  for (const { id } of reviews) await call(cookie, 'PUT', `/reviews/${id}`, { approve: true })
}
await call(host, 'POST', '/host/phase', { phase: 'play' })
db.close()

console.log(`Mock game ready. Log in as ${PLAYERS.join(', ')} with the password "${PASSWORD}".`)
