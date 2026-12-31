import { beforeEach, expect, test } from 'vitest'
import { createApp } from './app.ts'
import { emptyGame, type GameState, openGame } from './game.ts'
import { memoryStore } from './store.ts'

let app: ReturnType<typeof createApp>
beforeEach(() => {
  app = createApp(openGame(memoryStore()))
})

type Cards = {
  predictions: { id: number; marks: { userId: number }[] }[]
  cards: { userId: number; cells: number[] }[]
}

function client(cookie = '') {
  return async (method: string, path: string, body?: unknown) => {
    const res = await app.request(`/api${path}`, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie') }
  }
}

async function join(name: string) {
  const res = await client()('POST', '/register', { name, password: 'correct horse' })
  expect(res.status).toBe(200)
  return client(res.cookie?.split(';')[0])
}

async function submit(player: ReturnType<typeof client>, prefix: string, count: number) {
  for (let i = 0; i < count; i++) {
    expect((await player('POST', '/predictions', { text: `${prefix} idea ${i}` })).status).toBe(201)
  }
}

async function approveAll(player: ReturnType<typeof client>) {
  const items = (await player('GET', '/reviews')).body as { id: number; mine: number }[]
  for (const { id } of items.filter((item) => !item.mine)) {
    expect((await player('PUT', `/reviews/${id}`, { approve: true })).status).toBe(200)
  }
}

test('accounts: first is host, names are unique, passwords are checked', async () => {
  const ada = await join('Ada')
  const bob = await join('Bob')
  expect((await ada('GET', '/session')).body.user).toMatchObject({
    name: 'Ada',
    initials: 'A',
    isHost: true,
  })
  expect((await bob('GET', '/session')).body.user.isHost).toBe(false)
  const raw = await app.request('/api/session')
  expect(raw.headers.get('cache-control')).toBe('private, no-store')

  const anon = client()
  expect((await anon('POST', '/register', { name: 'ada', password: 'x'.repeat(8) })).status).toBe(
    409,
  )
  expect((await anon('POST', '/login', { name: 'Ada', password: 'wrong' })).status).toBe(401)
  expect((await anon('POST', '/login', { name: 'ada', password: 'correct horse' })).status).toBe(
    200,
  )
  expect((await anon('GET', '/overview')).status).toBe(401)

  await ada('POST', '/logout')
  expect((await ada('GET', '/session')).body.user).toBeNull()
})

test('an invite code, when set, is needed to join but not to log in', async () => {
  app = createApp(openGame(memoryStore()), { inviteCode: 'confetti' })
  const anon = client()
  const ada = { name: 'Ada', password: 'correct horse' }
  expect((await anon('GET', '/session')).body.inviteRequired).toBe(true)
  expect((await anon('POST', '/register', ada)).status).toBe(403)
  expect((await anon('POST', '/register', { ...ada, inviteCode: 'nope' })).status).toBe(403)
  expect((await anon('POST', '/register', { ...ada, inviteCode: ' confetti ' })).status).toBe(200)
  expect((await anon('POST', '/login', ada)).status).toBe(200)
})

test('repeated wrong passwords lock the account, even when sent in parallel', async () => {
  await join('Ada')
  const guesses = await Promise.all(
    Array.from({ length: 12 }, () => client()('POST', '/login', { name: 'Ada', password: 'nope' })),
  )
  expect(guesses.filter((g) => g.status === 401)).toHaveLength(10)
  expect(guesses.filter((g) => g.status === 429)).toHaveLength(2)
})

test('predictions: at most 10, no duplicates, only your own are editable', async () => {
  const ada = await join('Ada')
  const bob = await join('Bob')
  await submit(ada, 'Ada', 10)
  expect((await ada('POST', '/predictions', { text: 'One too many' })).status).toBe(409)
  expect((await bob('POST', '/predictions', { text: '  ada   IDEA 0 ' })).status).toBe(409)
  expect((await bob('POST', '/predictions', { text: 'x'.repeat(81) })).status).toBe(400)

  const { id } = (await ada('GET', '/predictions/mine')).body[0]
  expect((await bob('PATCH', `/predictions/${id}`, { text: 'Hijacked' })).status).toBe(404)
  expect((await bob('DELETE', `/predictions/${id}`)).status).toBe(404)
  expect((await ada('DELETE', `/predictions/${id}`)).status).toBe(200)
})

test('reviews: everyone votes on what others wrote, votes reset when the text changes', async () => {
  const ada = await join('Ada')
  const bob = await join('Bob')
  const cleo = await join('Cleo')
  await submit(ada, 'Ada', 1)
  // Voting is open while people are still submitting.
  expect((await bob('GET', '/reviews')).body).toHaveLength(1)
  expect((await bob('POST', '/host/phase', { phase: 'review' })).status).toBe(403)
  await ada('POST', '/host/phase', { phase: 'review' })

  const list = (await bob('GET', '/reviews')).body
  expect(list).toEqual([
    {
      id: expect.any(Number),
      text: 'Ada idea 0',
      author: 'Ada',
      mine: 0,
      vote: null,
      approvals: 0,
      rejections: 0,
    },
  ])
  const { id } = list[0]
  expect((await ada('PUT', `/reviews/${id}`, { approve: true })).status).toBe(409) // her own
  expect((await cleo('PUT', `/reviews/${id}`, { approve: true })).status).toBe(200)
  await bob('PUT', `/reviews/${id}`, { approve: true })
  await bob('PUT', `/reviews/${id}`, { approve: false })
  expect((await ada('GET', '/predictions/mine')).body[0]).toMatchObject({
    approvals: 1,
    rejections: 1,
  })
  expect((await ada('GET', '/reviews')).body[0]).toMatchObject({
    mine: 1,
    vote: null,
    rejections: 1,
  })
  expect((await ada('POST', '/predictions', { text: 'Too late' })).status).toBe(409)

  await ada('POST', '/host/phase', { phase: 'submit' })
  await ada('PATCH', `/predictions/${id}`, { text: 'Better idea' })
  expect((await ada('GET', '/predictions/mine')).body[0].rejections).toBe(0)

  expect((await bob('DELETE', `/host/predictions/${id}`)).status).toBe(403)
  expect((await ada('DELETE', `/host/predictions/${id}`)).status).toBe(200)
  expect((await ada('DELETE', `/host/predictions/${id}`)).status).toBe(404)
  expect((await bob('GET', '/reviews')).body).toEqual([])
})

test('host can remove players and reset passwords, but not their own', async () => {
  const ada = await join('Ada')
  const bob = await join('Bob')
  await submit(bob, 'Bob', 2)
  const { id } = (await ada('GET', '/host/players')).body[0]
  const own = (await ada('GET', '/session')).body.user.id
  expect((await bob('GET', '/host/players')).status).toBe(403)
  expect((await bob('DELETE', `/host/players/${own}`)).status).toBe(403)
  expect((await bob('POST', `/host/players/${own}/password`)).status).toBe(403)
  expect((await ada('DELETE', `/host/players/${own}`)).status).toBe(409)

  const { password } = (await ada('POST', `/host/players/${id}/password`)).body
  expect((await bob('GET', '/session')).body.user).toBeNull()
  const login = (pw: string) => client()('POST', '/login', { name: 'Bob', password: pw })
  expect((await login('correct horse')).status).toBe(401)
  expect((await login(password)).status).toBe(200)

  expect((await ada('PUT', `/host/players/${id}/blocked`, { blocked: true })).status).toBe(409)
  expect((await ada('DELETE', `/host/players/${id}`)).status).toBe(200)
  expect((await login(password)).status).toBe(401)
  expect((await ada('GET', '/overview')).body).toMatchObject({ total: 0 })
})

test('host can rename players and themselves, and both names work for logging in', async () => {
  const ada = await join('Ada')
  const bob = await join('Bob')
  const { id } = (await ada('GET', '/host/players')).body[0]
  const own = (await ada('GET', '/session')).body.user.id
  const path = `/host/players/${id}`
  expect((await bob('PATCH', path, { name: 'Boss' })).status).toBe(403)
  expect((await ada('PATCH', path, { name: 'ada' })).status).toBe(409)
  expect((await ada('PATCH', path, { name: 'B' })).status).toBe(400)
  expect((await ada('PATCH', '/host/players/99', { name: 'Nobody' })).status).toBe(404)
  expect((await ada('PATCH', path, { name: 'bob' })).status).toBe(200) // only the case changes
  expect((await ada('PATCH', path, { name: ' Robert ' })).status).toBe(200)
  expect((await ada('PATCH', `/host/players/${own}`, { name: 'Ada L' })).status).toBe(200)

  expect((await bob('GET', '/session')).body.user.name).toBe('Robert') // still logged in
  const login = (name: string) => client()('POST', '/login', { name, password: 'correct horse' })
  expect((await login('Bob')).status).toBe(200)
  expect((await login('Robert')).status).toBe(200)
  expect((await ada('GET', '/overview')).body.players).toMatchObject([
    { name: 'Ada L', initials: 'A' },
    { name: 'Robert', initials: 'R' },
  ])
  // Neither of the two names is free for anyone else.
  for (const name of ['Bob', 'Robert']) {
    const taken = await client()('POST', '/register', { name, password: 'correct horse' })
    expect(taken.status).toBe(409)
  }
  await ada('PATCH', path, { name: 'Bob' })
  expect((await bob('GET', '/session')).body.user.name).toBe('Bob')
  expect((await login('Robert')).status).toBe(401)
})

test('dealing with fewer than 25 predictions leaves blank squares', async () => {
  const ada = await join('Ada')
  const bob = await join('Bob')
  await submit(bob, 'Bob', 7)
  await approveAll(ada)
  expect((await ada('POST', '/host/phase', { phase: 'play' })).status).toBe(200)
  expect((await ada('GET', '/reviews')).status).toBe(409)
  const { cards } = (await bob('GET', '/cards')).body
  expect(cards).toHaveLength(2)
  for (const { cells } of cards) {
    expect(cells).toHaveLength(25)
    const filled = cells.filter((id: number | null) => id !== null)
    expect(filled).toHaveLength(7)
    expect(new Set(filled).size).toBe(7)
  }
})

test('dealing: 25 distinct approved predictions each, then the host calls them', async () => {
  const players = [await join('Ada'), await join('Bob'), await join('Cleo')] as const
  const [ada, bob, cleo] = players
  for (const [i, p] of players.entries()) await submit(p, `P${i}`, 10)
  expect((await ada('POST', '/host/phase', { phase: 'play' })).status).toBe(409)
  await ada('POST', '/host/phase', { phase: 'review' })
  expect((await ada('POST', '/host/phase', { phase: 'play' })).status).toBe(409) // none approved
  await approveAll(ada)
  await approveAll(bob)
  expect((await ada('GET', '/session')).body.phase).toBe('review')
  // Ties are not approved: Bob accepts one of Ada's, Cleo rejects it.
  const mine = (await ada('GET', '/predictions/mine')).body[0].id
  await cleo('PUT', `/reviews/${mine}`, { approve: false })
  expect((await ada('GET', '/overview')).body).toMatchObject({ total: 30, approved: 29 })

  expect((await ada('POST', '/host/phase', { phase: 'play' })).status).toBe(200)
  const { cards, predictions } = (await cleo('GET', '/cards')).body as Cards
  expect(cards).toHaveLength(3)
  expect(predictions).toHaveLength(new Set(cards.flatMap((card) => card.cells)).size)
  const approved = new Set(predictions.map((p) => p.id))
  for (const { cells } of cards) {
    expect(new Set(cells).size).toBe(25)
    expect(cells.every((id) => approved.has(id) && id !== mine)).toBe(true)
  }
  expect(cards[0]?.cells).not.toEqual(cards[1]?.cells)

  const target = predictions[0]?.id
  expect((await ada('DELETE', `/host/predictions/${target}`)).status).toBe(409)

  // Everyone marks their own card; for the others it is only visible who did.
  const adaId = (await ada('GET', '/session')).body.user.id
  const bobId = (await bob('GET', '/session')).body.user.id
  const cellsOf = (id: number) => cards.find((card) => card.userId === id)?.cells ?? []
  const shared = cellsOf(adaId).find((id) => cellsOf(bobId).includes(id))
  const marksOf = async (id: number | undefined) =>
    ((await cleo('GET', '/cards')).body as Cards).predictions
      .find((p) => p.id === id)
      ?.marks.map((mark) => mark.userId)
  const mark = async (player: typeof ada, id: number | undefined, marked: boolean) =>
    (await player('PUT', `/marks/${id}`, { marked })).status
  expect(await mark(ada, shared, true)).toBe(200)
  expect(await marksOf(shared)).toEqual([adaId])
  expect(await mark(bob, shared, true)).toBe(200)
  expect(await marksOf(shared)).toEqual([adaId, bobId])
  expect(await mark(ada, shared, false)).toBe(200)
  expect(await marksOf(shared)).toEqual([bobId])
  const notOnAdas = predictions.find((p) => !cellsOf(adaId).includes(p.id))?.id
  expect(await mark(ada, notOnAdas, true)).toBe(404)
  expect(await mark(ada, mine, true)).toBe(404)

  expect((await ada('DELETE', `/host/players/${bobId}`)).status).toBe(409)
  await ada('PUT', `/host/players/${bobId}/blocked`, { blocked: true })
  expect((await bob('GET', '/cards')).status).toBe(401)
  const login = { name: 'Bob', password: 'correct horse' }
  expect((await client()('POST', '/login', login)).status).toBe(403)
  expect((await ada('GET', '/cards')).body.cards).toHaveLength(3)
  await ada('PUT', `/host/players/${bobId}/blocked`, { blocked: false })
  expect((await client()('POST', '/login', login)).status).toBe(200)

  expect((await ada('POST', '/host/phase', { phase: 'review' })).status).toBe(409)
  expect(
    (await client()('POST', '/register', { name: 'Late', password: 'x'.repeat(8) })).status,
  ).toBe(409)
})

test('host can reword any prediction, before and after the deal, without losing votes', async () => {
  const ada = await join('Ada')
  const bob = await join('Bob')
  await submit(bob, 'Bob', 2)
  await approveAll(ada)
  const { id } = (await ada('GET', '/reviews')).body[0]
  const path = `/host/predictions/${id}`
  expect((await bob('PATCH', path, { text: 'Not the host' })).status).toBe(403)
  expect((await ada('PATCH', path, { text: 'bob IDEA 1' })).status).toBe(409)
  expect((await ada('PATCH', '/host/predictions/99', { text: 'Nowhere' })).status).toBe(404)
  expect((await ada('PATCH', path, { text: 'Clearer' })).status).toBe(200)
  const reviews = (await bob('GET', '/reviews')).body
  expect(reviews.find((r: { id: number }) => r.id === id)).toMatchObject({
    text: 'Clearer',
    author: 'Bob',
    approvals: 1,
  })

  await ada('POST', '/host/phase', { phase: 'play' })
  await bob('PUT', `/marks/${id}`, { marked: true })
  expect((await ada('PATCH', path, { text: 'Clearest' })).status).toBe(200)
  const { predictions } = (await bob('GET', '/cards')).body
  expect(predictions.find((p: { id: number }) => p.id === id)).toMatchObject({
    text: 'Clearest',
    marks: [{ userId: 2 }],
  })
})

test('several servers on one store keep every change and the login lock', async () => {
  const store = memoryStore()
  const servers = [1, 2, 3].map(() => createApp(openGame(store)))
  app = servers[0] as typeof app
  const ada = await join('Ada')
  const bob = await join('Bob')
  const sent = await Promise.all(
    servers.flatMap((server, s) =>
      [ada, bob].map((player, p) => {
        app = server
        return player('POST', '/predictions', { text: `Idea ${s}-${p}` })
      }),
    ),
  )
  expect(sent.map((r) => r.status)).toEqual(Array(6).fill(201))
  for (const server of servers) {
    app = server
    expect((await ada('GET', '/overview')).body.total).toBe(6)
  }

  const same = await Promise.all(
    servers.map((server) => {
      app = server
      return ada('POST', '/predictions', { text: 'Only once' })
    }),
  )
  expect(same.map((r) => r.status).sort()).toEqual([201, 409, 409])

  const statuses: number[] = []
  for (let i = 0; i < 12; i++) {
    app = servers[i % 3] as typeof app
    statuses.push((await client()('POST', '/login', { name: 'Ada', password: 'nope' })).status)
  }
  expect(statuses).toEqual([...Array(10).fill(401), 429, 429])
})

test('older games: marks count for every card with the prediction, votes on your own do not', async () => {
  const store = memoryStore()
  const old = { userId: 1, votes: {} }
  const state = {
    ...emptyGame(),
    users: [1, 2, 3].map((id) => ({
      id,
      name: `P${id}`,
      passwordHash: 'x',
      isHost: id === 1,
      blocked: false,
    })),
    predictions: [
      { ...old, id: 1, text: 'Called', calledAt: 5, votes: { 1: true, 2: true } },
      { ...old, id: 2, text: 'Open', calledAt: null },
    ],
    cards: { 1: [1, 2], 2: [null, 1], 3: [2, null] },
  } as unknown as GameState
  await store.save({ state, version: 1 }, { state: emptyGame(), version: 0 })
  const { predictions } = await openGame(store).read()
  expect(predictions).toEqual([
    { ...old, id: 1, text: 'Called', marks: { 1: 5, 2: 5 }, votes: { 2: true } },
    { ...old, id: 2, text: 'Open', marks: {} },
  ])
})
