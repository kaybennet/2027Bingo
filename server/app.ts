import { randomBytes, randomInt } from 'node:crypto'
import { zValidator } from '@hono/zod-validator'
import { type Context, Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import { CARD_CELLS, MAX_LENGTH, MAX_PREDICTIONS, type Phase } from '../shared/bingo.ts'
import { initials } from '../shared/initials.ts'
import { DUMMY_HASH, hashPassword, hashToken, newToken, verifyPassword } from './auth.ts'
import {
  endSessions,
  findByName,
  type Game,
  type GameState,
  type StoredPrediction,
  type StoredUser,
  sameText,
  shownName,
  tally,
} from './game.ts'

const COOKIE = 'bingo_session'
// The game runs all year; 400 days is the longest lifetime browsers allow.
const SESSION_SECONDS = 400 * 24 * 60 * 60
const MAX_FAILED_LOGINS = 10
const LOCKOUT_MS = 15 * 60 * 1000

type User = { id: number; name: string; isHost: boolean }
type Env = { Variables: { user: User; state: GameState } }

// For checks below without their own message.
z.config(z.locales.de())

const fail = (status: 400 | 401 | 403 | 404 | 409 | 429, message: string) =>
  new HTTPException(status, { message })

const json = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result) => {
    if (!result.success) throw fail(400, result.error.issues[0]?.message ?? 'Ungültige Eingabe.')
  })

const idParam = zValidator('param', z.object({ id: z.coerce.number().int().positive() }), (r) => {
  if (!r.success) throw fail(404, 'Nicht gefunden.')
})

const Credentials = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Namen brauchen mindestens 2 Zeichen.')
    .max(20, 'Namen dürfen höchstens 20 Zeichen haben.')
    .regex(
      /^[\p{L}\p{N} _-]+$/u,
      'Namen dürfen nur Buchstaben, Zahlen, Leerzeichen, - und _ enthalten.',
    ),
  password: z
    .string()
    .min(8, 'Passwörter brauchen mindestens 8 Zeichen.')
    .max(200, 'Passwörter dürfen höchstens 200 Zeichen haben.'),
})

const Registration = Credentials.extend({ inviteCode: z.string().trim().max(200).optional() })

const Prediction = z.object({
  text: z
    .string()
    .transform((s) => s.replace(/\s+/g, ' ').trim())
    .pipe(
      z
        .string()
        .min(3, 'Schreib mindestens 3 Zeichen.')
        .max(MAX_LENGTH, `Höchstens ${MAX_LENGTH} Zeichen, damit es auf ein Feld passt.`),
    ),
})

function shuffled<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[out[i], out[j]] = [out[j] as T, out[i] as T]
  }
  return out
}

const byText = (a: { text: string }, b: { text: string }) =>
  a.text.localeCompare(b.text, 'de', { numeric: true })

function requirePhase(state: GameState, expected: Phase, message: string) {
  if (state.phase !== expected) throw fail(409, message)
}

/** Voting runs alongside submissions and only ends when the cards are dealt. */
function requireNotDealt(state: GameState) {
  if (state.phase === 'play')
    throw fail(409, 'Die Karten sind ausgeteilt, die Abstimmung ist vorbei.')
}

function requireUniqueText(state: GameState, text: string, exceptId?: number) {
  if (state.predictions.some((p) => p.id !== exceptId && sameText(p.text, text)))
    throw fail(409, 'Genau das hat schon jemand vorhergesagt.')
}

function requireFreeName(state: GameState, name: string, exceptId?: number) {
  const others = state.users.filter((u) => u.id !== exceptId)
  if (findByName(others, name))
    throw fail(409, 'Der Name ist schon vergeben. Such dir einen anderen aus.')
}

function findPrediction(state: GameState, id: number, userId?: number): StoredPrediction {
  const found = state.predictions.find(
    (p) => p.id === id && (userId === undefined || p.userId === userId),
  )
  if (!found) throw fail(404, 'Diese Vorhersage gibt es nicht.')
  return found
}

function removePrediction(state: GameState, { id }: StoredPrediction) {
  state.predictions = state.predictions.filter((p) => p.id !== id)
}

/** The player a host action is aimed at. Hosts can't lock themselves out. */
function findOtherPlayer(state: GameState, id: number, host: User) {
  if (id === host.id) throw fail(409, 'Das geht nicht mit deinem eigenen Konto.')
  const player = state.users.find((u) => u.id === id)
  if (!player) throw fail(404, 'Dieses Konto gibt es nicht.')
  return player
}

const authorNames = (state: GameState) => new Map(state.users.map((u) => [u.id, shownName(u)]))

const playerInitials = (users: StoredUser[]) =>
  initials(users.map((u) => ({ id: u.id, name: shownName(u) })))

function dealCards(state: GameState) {
  const pool = state.predictions.filter((p) => tally(p).approved)
  if (!pool.length)
    throw fail(409, 'Zum Austeilen braucht es mindestens eine angenommene Vorhersage.')
  for (const user of state.users) {
    const picks = shuffled(pool)
      .slice(0, CARD_CELLS)
      .map((p) => p.id)
    // With fewer than 25 predictions, the leftover squares stay blank.
    state.cards[user.id] = shuffled(Array.from({ length: CARD_CELLS }, (_, i) => picks[i] ?? null))
  }
}

/** With an invite code set, only people who know it can create an account. */
export function createApp(game: Game, { inviteCode }: { inviteCode?: string } = {}) {
  function currentUser(c: Context, state: GameState): User | null {
    const token = getCookie(c, COOKIE)
    const session = token && state.sessions[hashToken(token)]
    if (!session || session.expiresAt <= Date.now()) return null
    const user = state.users.find((u) => u.id === session.userId)
    return user && !user.blocked
      ? { id: user.id, name: shownName(user), isHost: user.isHost }
      : null
  }

  function addSession(state: GameState, userId: number, token: string) {
    const now = Date.now()
    for (const [hash, session] of Object.entries(state.sessions)) {
      if (session.expiresAt <= now) delete state.sessions[hash]
    }
    state.sessions[hashToken(token)] = { userId, expiresAt: now + SESSION_SECONDS * 1000 }
  }

  function sendSession(c: Context, token: string) {
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      secure:
        c.req.header('x-forwarded-proto') === 'https' || new URL(c.req.url).protocol === 'https:',
      path: '/',
      maxAge: SESSION_SECONDS,
    })
  }

  /** Also hands the loaded game to the route, so that reading takes a single request. */
  const signedIn = createMiddleware<Env>(async (c, next) => {
    const state = await game.read()
    const user = currentUser(c, state)
    if (!user) throw fail(401, 'Bitte melde dich zuerst an.')
    c.set('user', user)
    c.set('state', state)
    await next()
  })

  const hostOnly = createMiddleware<Env>(async (c, next) => {
    if (!c.get('user').isHost) throw fail(403, 'Das kann nur der Host.')
    await next()
  })

  return (
    new Hono<Env>()
      .basePath('/api')
      .notFound((c) => c.json({ error: 'Nicht gefunden.' }, 404))
      .onError((error, c) => {
        if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
        console.error(error)
        return c.json(
          { error: 'Auf dem Server ist etwas schiefgegangen. Versuch es noch einmal.' },
          500,
        )
      })

      // Answers depend on who is asking, so no browser or proxy may store them.
      .use(async (c, next) => {
        await next()
        c.header('Cache-Control', 'private, no-store')
      })

      .get('/session', async (c) => {
        const state = await game.read()
        const user = currentUser(c, state)
        return c.json({
          user: user && { ...user, initials: playerInitials(state.users).get(user.id) ?? '' },
          phase: state.phase,
          inviteRequired: Boolean(inviteCode),
        })
      })

      .post('/register', json(Registration), async (c) => {
        const { name, password, inviteCode: given } = c.req.valid('json')
        if (inviteCode && given !== inviteCode) {
          throw fail(403, 'Der Einladungscode stimmt nicht. Frag den Host danach.')
        }
        const passwordHash = await hashPassword(password)
        const token = newToken()
        await game.change((state) => {
          if (state.phase === 'play')
            throw fail(
              409,
              'Die Karten sind schon ausgeteilt, deshalb kann niemand mehr neu mitspielen.',
            )
          requireFreeName(state, name)
          const id = state.nextUserId++
          // The first account hosts the game.
          const isHost = state.users.length === 0
          state.users.push({ id, name, passwordHash, isHost, blocked: false })
          addSession(state, id, token)
        })
        sendSession(c, token)
        return c.json({ ok: true })
      })

      .post(
        '/login',
        json(z.object({ name: z.string().trim().max(200), password: z.string().max(200) })),
        async (c) => {
          const { name, password } = c.req.valid('json')
          const known = findByName((await game.read()).users, name)
          // Count the attempt before the slow hash so parallel guesses can't slip past the limit.
          const user = known
            ? await game.change((state) => {
                const found = findByName(state.users, name)
                if (!found) return undefined
                const record = state.failedLogins[found.id]
                const failures = record && record.until > Date.now() ? record.count : 0
                if (failures >= MAX_FAILED_LOGINS) {
                  throw fail(
                    429,
                    'Zu viele falsche Passwörter. Versuch es in 15 Minuten noch einmal.',
                  )
                }
                state.failedLogins[found.id] = {
                  count: failures + 1,
                  until: Date.now() + LOCKOUT_MS,
                }
                return found
              })
            : undefined
          const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH)
          if (!user || !valid) throw fail(401, 'Name und Passwort passen nicht zusammen.')
          const token = newToken()
          const blocked = await game.change((state) => {
            const current = state.users.find((u) => u.id === user.id)
            // The account or its password may have changed while the hash was checked.
            if (current?.passwordHash !== user.passwordHash)
              throw fail(401, 'Name und Passwort passen nicht zusammen.')
            delete state.failedLogins[user.id]
            if (!current.blocked) addSession(state, user.id, token)
            return current.blocked
          })
          if (blocked) throw fail(403, 'Der Host hat dieses Konto gesperrt.')
          sendSession(c, token)
          return c.json({ ok: true })
        },
      )

      .post('/logout', async (c) => {
        const token = getCookie(c, COOKIE)
        // Unknown tokens cost no write.
        if (token && (await game.read()).sessions[hashToken(token)]) {
          await game.change((state) => {
            delete state.sessions[hashToken(token)]
          })
        }
        deleteCookie(c, COOKIE, { path: '/' })
        return c.json({ ok: true })
      })

      .get('/overview', signedIn, (c) => {
        const { users, predictions } = c.get('state')
        const letters = playerInitials(users)
        return c.json({
          players: users.map((u) => ({
            id: u.id,
            name: shownName(u),
            initials: letters.get(u.id) ?? '',
            isHost: Number(u.isHost),
            submitted: predictions.filter((p) => p.userId === u.id).length,
            reviewed: predictions.filter((p) => u.id in p.votes).length,
          })),
          total: predictions.length,
          approved: predictions.filter((p) => tally(p).approved).length,
        })
      })

      .get('/predictions/mine', signedIn, (c) =>
        c.json(
          c
            .get('state')
            .predictions.filter((p) => p.userId === c.get('user').id)
            .map((p) => {
              const { approvals, rejections } = tally(p)
              return { id: p.id, text: p.text, approvals, rejections }
            }),
        ),
      )

      .post('/predictions', signedIn, json(Prediction), async (c) => {
        const userId = c.get('user').id
        const { text } = c.req.valid('json')
        await game.change((state) => {
          requirePhase(state, 'submit', 'Das Einreichen ist beendet.')
          // The host may have removed this player a moment ago.
          if (!state.users.some((u) => u.id === userId))
            throw fail(401, 'Bitte melde dich zuerst an.')
          if (state.predictions.filter((p) => p.userId === userId).length >= MAX_PREDICTIONS) {
            throw fail(409, `Du hast alle ${MAX_PREDICTIONS} Vorhersagen aufgebraucht.`)
          }
          requireUniqueText(state, text)
          state.predictions.push({
            id: state.nextPredictionId++,
            userId,
            text,
            marks: {},
            votes: {},
          })
        })
        return c.json({ ok: true }, 201)
      })

      .patch('/predictions/:id', signedIn, idParam, json(Prediction), async (c) => {
        const { id } = c.req.valid('param')
        const { text } = c.req.valid('json')
        await game.change((state) => {
          requirePhase(state, 'submit', 'Das Einreichen ist beendet.')
          const prediction = findPrediction(state, id, c.get('user').id)
          if (prediction.text === text) return
          requireUniqueText(state, text, id)
          prediction.text = text
          // Earlier votes were about different wording.
          prediction.votes = {}
        })
        return c.json({ ok: true })
      })

      .delete('/predictions/:id', signedIn, idParam, async (c) => {
        await game.change((state) => {
          requirePhase(state, 'submit', 'Das Einreichen ist beendet.')
          removePrediction(state, findPrediction(state, c.req.valid('param').id, c.get('user').id))
        })
        return c.json({ ok: true })
      })

      // Everyone sees everything but votes only on what others wrote. Alphabetical order mixes the authors.
      .get('/reviews', signedIn, (c) => {
        const state = c.get('state')
        requireNotDealt(state)
        const userId = c.get('user').id
        const names = authorNames(state)
        return c.json(
          state.predictions.toSorted(byText).map((p) => {
            const { approvals, rejections } = tally(p)
            const vote = p.votes[userId]
            return {
              id: p.id,
              text: p.text,
              author: names.get(p.userId) ?? '',
              mine: Number(p.userId === userId),
              vote: vote === undefined ? null : Number(vote),
              approvals,
              rejections,
            }
          }),
        )
      })

      .put(
        '/reviews/:id',
        signedIn,
        idParam,
        json(z.object({ approve: z.boolean() })),
        async (c) => {
          const userId = c.get('user').id
          await game.change((state) => {
            requireNotDealt(state)
            if (!state.users.some((u) => u.id === userId))
              throw fail(401, 'Bitte melde dich zuerst an.')
            const prediction = findPrediction(state, c.req.valid('param').id)
            if (prediction.userId === userId)
              throw fail(409, 'Deine eigenen Vorhersagen bewerten die anderen.')
            prediction.votes[userId] = c.req.valid('json').approve
          })
          return c.json({ ok: true })
        },
      )

      .get('/cards', signedIn, (c) => {
        const state = c.get('state')
        requirePhase(state, 'play', 'Die Karten sind noch nicht ausgeteilt.')
        const names = authorNames(state)
        const letters = playerInitials(state.users)
        const dealt = new Set(Object.values(state.cards).flat())
        return c.json({
          predictions: state.predictions
            .filter((p) => dealt.has(p.id))
            .sort(byText)
            .map(({ id, text, userId, marks }) => ({
              id,
              text,
              author: names.get(userId) ?? '',
              marks: Object.entries(marks).map(([by, at]) => ({ userId: Number(by), at })),
            })),
          cards: state.users.flatMap((u) => {
            const cells = state.cards[u.id]
            return cells
              ? [{ userId: u.id, name: shownName(u), initials: letters.get(u.id) ?? '', cells }]
              : []
          }),
        })
      })

      // Players only mark their own card. Everyone else with the prediction just gets a hint.
      .put('/marks/:id', signedIn, idParam, json(z.object({ marked: z.boolean() })), async (c) => {
        const now = Date.now()
        const userId = c.get('user').id
        await game.change((state) => {
          requirePhase(state, 'play', 'Die Karten sind noch nicht ausgeteilt.')
          const { id } = c.req.valid('param')
          if (!state.cards[userId]?.includes(id))
            throw fail(404, 'Diese Vorhersage ist nicht auf deiner Karte.')
          const { marks } = findPrediction(state, id)
          if (c.req.valid('json').marked) marks[userId] ??= now
          else delete marks[userId]
        })
        return c.json({ ok: true })
      })

      // For typos and unclear wording, so votes and marks stay. Works after the deal too.
      .patch('/host/predictions/:id', signedIn, hostOnly, idParam, json(Prediction), async (c) => {
        const { id } = c.req.valid('param')
        const { text } = c.req.valid('json')
        await game.change((state) => {
          const prediction = findPrediction(state, id)
          requireUniqueText(state, text, id)
          prediction.text = text
        })
        return c.json({ ok: true })
      })

      .delete('/host/predictions/:id', signedIn, hostOnly, idParam, async (c) => {
        await game.change((state) => {
          requireNotDealt(state)
          removePrediction(state, findPrediction(state, c.req.valid('param').id))
        })
        return c.json({ ok: true })
      })

      .get('/host/players', signedIn, hostOnly, (c) =>
        c.json(
          c
            .get('state')
            .users.filter((u) => u.id !== c.get('user').id)
            .map((u) => ({ id: u.id, name: shownName(u), blocked: Number(u.blocked) }))
            .sort((a, b) => a.name.localeCompare(b.name, 'de')),
        ),
      )

      // Works on the host's own name too. Only what is shown changes: both names work for logging in.
      .patch(
        '/host/players/:id',
        signedIn,
        hostOnly,
        idParam,
        json(Credentials.pick({ name: true })),
        async (c) => {
          const { id } = c.req.valid('param')
          const { name } = c.req.valid('json')
          await game.change((state) => {
            const player = state.users.find((u) => u.id === id)
            if (!player) throw fail(404, 'Dieses Konto gibt es nicht.')
            requireFreeName(state, name, id)
            if (name === player.name) delete player.alias
            else player.alias = name
          })
          return c.json({ ok: true })
        },
      )

      // Also deletes their predictions; their votes stop counting (see game.ts). This is only safe before cards exist.
      .delete('/host/players/:id', signedIn, hostOnly, idParam, async (c) => {
        await game.change((state) => {
          if (state.phase === 'play') {
            throw fail(
              409,
              'Die Vorhersagen dieses Kontos sind schon auf Karten. Sperr es stattdessen.',
            )
          }
          const { id } = findOtherPlayer(state, c.req.valid('param').id, c.get('user'))
          state.users = state.users.filter((u) => u.id !== id)
          state.predictions = state.predictions.filter((p) => p.userId !== id)
          delete state.failedLogins[id]
          endSessions(state, id)
        })
        return c.json({ ok: true })
      })

      .put(
        '/host/players/:id/blocked',
        signedIn,
        hostOnly,
        idParam,
        json(z.object({ blocked: z.boolean() })),
        async (c) => {
          const { blocked } = c.req.valid('json')
          await game.change((state) => {
            requirePhase(
              state,
              'play',
              'Vor dem Austeilen kannst du das Konto stattdessen entfernen.',
            )
            const player = findOtherPlayer(state, c.req.valid('param').id, c.get('user'))
            player.blocked = blocked
            if (blocked) endSessions(state, player.id)
          })
          return c.json({ ok: true })
        },
      )

      .post('/host/players/:id/password', signedIn, hostOnly, idParam, async (c) => {
        const password = randomBytes(6).toString('hex')
        const passwordHash = await hashPassword(password)
        await game.change((state) => {
          const player = findOtherPlayer(state, c.req.valid('param').id, c.get('user'))
          player.passwordHash = passwordHash
          delete state.failedLogins[player.id]
          endSessions(state, player.id)
        })
        return c.json({ password })
      })

      .post(
        '/host/phase',
        signedIn,
        hostOnly,
        json(z.object({ phase: z.enum(['submit', 'review', 'play']) })),
        async (c) => {
          const next = c.req.valid('json').phase
          await game.change((state) => {
            if (state.phase === 'play')
              throw fail(409, 'Die Karten sind ausgeteilt. Es gibt kein Zurück.')
            if (next === 'play') dealCards(state)
            state.phase = next
          })
          return c.json({ ok: true })
        },
      )
  )
}

export type AppType = ReturnType<typeof createApp>
