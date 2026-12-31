import { randomBytes, randomInt } from 'node:crypto'
import { zValidator } from '@hono/zod-validator'
import { type Context, Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import { CARD_CELLS, MAX_LENGTH, MAX_PREDICTIONS, type Phase } from '../shared/bingo.ts'
import { DUMMY_HASH, hashPassword, hashToken, newToken, verifyPassword } from './auth.ts'
import type { Db } from './db.ts'

const COOKIE = 'bingo_session'
// The game runs all year; 400 days is the longest lifetime browsers allow.
const SESSION_SECONDS = 400 * 24 * 60 * 60
const MAX_FAILED_LOGINS = 10
const LOCKOUT_MS = 15 * 60 * 1000

type User = { id: number; name: string; isHost: boolean }
type Env = { Variables: { user: User } }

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

const isUniqueViolation = (error: unknown) =>
  error instanceof Error && error.message.includes('UNIQUE constraint failed')

function shuffled<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[out[i], out[j]] = [out[j] as T, out[i] as T]
  }
  return out
}

/** With an invite code set, only people who know it can create an account. */
export function createApp(db: Db, { inviteCode }: { inviteCode?: string } = {}) {
  const failedLogins = new Map<number, { count: number; until: number }>()

  const phase = () => (db.get<{ phase: Phase }>('SELECT phase FROM game') as { phase: Phase }).phase

  function requirePhase(expected: Phase, message: string) {
    if (phase() !== expected) throw fail(409, message)
  }

  /** Voting runs alongside submissions and only ends when the cards are dealt. */
  function requireNotDealt() {
    if (phase() === 'play')
      throw fail(409, 'Die Karten sind ausgeteilt, die Abstimmung ist vorbei.')
  }

  function currentUser(c: Context): User | null {
    const token = getCookie(c, COOKIE)
    if (!token) return null
    const row = db.get<{ id: number; name: string; is_host: number }>(
      `SELECT u.id, u.name, u.is_host FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.blocked = 0`,
      hashToken(token),
      Date.now(),
    )
    return row ? { id: row.id, name: row.name, isHost: row.is_host === 1 } : null
  }

  function startSession(c: Context, userId: number) {
    const token = newToken()
    db.run('DELETE FROM sessions WHERE expires_at <= ?', Date.now())
    db.run(
      'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
      hashToken(token),
      userId,
      Date.now() + SESSION_SECONDS * 1000,
    )
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      secure:
        c.req.header('x-forwarded-proto') === 'https' || new URL(c.req.url).protocol === 'https:',
      path: '/',
      maxAge: SESSION_SECONDS,
    })
  }

  const signedIn = createMiddleware<Env>(async (c, next) => {
    const user = currentUser(c)
    if (!user) throw fail(401, 'Bitte melde dich zuerst an.')
    c.set('user', user)
    await next()
  })

  const hostOnly = createMiddleware<Env>(async (c, next) => {
    if (!c.get('user').isHost) throw fail(403, 'Das kann nur der Host.')
    await next()
  })

  /** The player a host action is aimed at. Hosts can't lock themselves out. */
  function requireOtherPlayer(id: number, host: User) {
    if (id === host.id) throw fail(409, 'Das geht nicht mit deinem eigenen Konto.')
    if (!db.get('SELECT id FROM users WHERE id = ?', id)) {
      throw fail(404, 'Dieses Konto gibt es nicht.')
    }
  }

  function dealCards() {
    const pool = db.all<{ id: number }>('SELECT id FROM tallied WHERE approved')
    if (!pool.length)
      throw fail(409, 'Zum Austeilen braucht es mindestens eine angenommene Vorhersage.')
    for (const user of db.all<{ id: number }>('SELECT id FROM users')) {
      const picks = shuffled(pool).slice(0, CARD_CELLS)
      // With fewer than 25 predictions, the leftover squares stay blank (no row).
      const positions = shuffled(Array.from({ length: CARD_CELLS }, (_, i) => i))
      for (const [i, prediction] of picks.entries()) {
        db.run(
          'INSERT INTO card_cells (user_id, position, prediction_id) VALUES (?, ?, ?)',
          user.id,
          positions[i] as number,
          prediction.id,
        )
      }
    }
  }

  return (
    new Hono<Env>()
      .basePath('/api')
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

      .get('/session', (c) =>
        c.json({ user: currentUser(c), phase: phase(), inviteRequired: Boolean(inviteCode) }),
      )

      .post('/register', json(Registration), async (c) => {
        const { name, password, inviteCode: given } = c.req.valid('json')
        if (inviteCode && given !== inviteCode) {
          throw fail(403, 'Der Einladungscode stimmt nicht. Frag den Host danach.')
        }
        const passwordHash = await hashPassword(password)
        const userId = db.transaction(() => {
          if (phase() === 'play')
            throw fail(
              409,
              'Die Karten sind schon ausgeteilt, deshalb kann niemand mehr neu mitspielen.',
            )
          try {
            // The first account hosts the game.
            return Number(
              db.run(
                `INSERT INTO users (name, password_hash, is_host)
               VALUES (?, ?, NOT EXISTS (SELECT 1 FROM users))`,
                name,
                passwordHash,
              ).lastInsertRowid,
            )
          } catch (error) {
            if (isUniqueViolation(error))
              throw fail(409, 'Der Name ist schon vergeben. Such dir einen anderen aus.')
            throw error
          }
        })
        startSession(c, userId)
        return c.json({ ok: true })
      })

      .post(
        '/login',
        json(z.object({ name: z.string().trim().max(200), password: z.string().max(200) })),
        async (c) => {
          const { name, password } = c.req.valid('json')
          const user = db.get<{ id: number; password_hash: string; blocked: number }>(
            'SELECT id, password_hash, blocked FROM users WHERE name = ?',
            name,
          )
          const record = user && failedLogins.get(user.id)
          const failures = record && record.until > Date.now() ? record.count : 0
          if (failures >= MAX_FAILED_LOGINS) {
            throw fail(429, 'Zu viele falsche Passwörter. Versuch es in 15 Minuten noch einmal.')
          }
          // Count the attempt before the slow hash so parallel guesses can't slip past the limit.
          if (user)
            failedLogins.set(user.id, { count: failures + 1, until: Date.now() + LOCKOUT_MS })
          const valid = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH)
          if (!user || !valid) throw fail(401, 'Name und Passwort passen nicht zusammen.')
          failedLogins.delete(user.id)
          if (user.blocked) throw fail(403, 'Der Host hat dieses Konto gesperrt.')
          startSession(c, user.id)
          return c.json({ ok: true })
        },
      )

      .post('/logout', (c) => {
        const token = getCookie(c, COOKIE)
        if (token) db.run('DELETE FROM sessions WHERE token_hash = ?', hashToken(token))
        deleteCookie(c, COOKIE, { path: '/' })
        return c.json({ ok: true })
      })

      .get('/overview', signedIn, (c) => {
        const players = db.all<{
          id: number
          name: string
          isHost: number
          submitted: number
          reviewed: number
        }>(
          `SELECT u.id, u.name, u.is_host AS isHost,
           (SELECT COUNT(*) FROM predictions p WHERE p.user_id = u.id) AS submitted,
           (SELECT COUNT(*) FROM reviews r WHERE r.user_id = u.id) AS reviewed
         FROM users u ORDER BY u.id`,
        )
        const totals = db.get<{ total: number; approved: number }>(
          'SELECT COUNT(*) AS total, COALESCE(SUM(approved), 0) AS approved FROM tallied',
        ) as { total: number; approved: number }
        return c.json({ players, ...totals })
      })

      .get('/predictions/mine', signedIn, (c) =>
        c.json(
          db.all<{ id: number; text: string; approvals: number; rejections: number }>(
            'SELECT id, text, approvals, rejections FROM tallied WHERE user_id = ? ORDER BY id',
            c.get('user').id,
          ),
        ),
      )

      .post('/predictions', signedIn, json(Prediction), (c) => {
        const userId = c.get('user').id
        db.transaction(() => {
          requirePhase('submit', 'Das Einreichen ist beendet.')
          const { n } = db.get<{ n: number }>(
            'SELECT COUNT(*) AS n FROM predictions WHERE user_id = ?',
            userId,
          ) as { n: number }
          if (n >= MAX_PREDICTIONS) {
            throw fail(409, `Du hast alle ${MAX_PREDICTIONS} Vorhersagen aufgebraucht.`)
          }
          try {
            db.run(
              'INSERT INTO predictions (user_id, text) VALUES (?, ?)',
              userId,
              c.req.valid('json').text,
            )
          } catch (error) {
            if (isUniqueViolation(error))
              throw fail(409, 'Genau das hat schon jemand vorhergesagt.')
            throw error
          }
        })
        return c.json({ ok: true }, 201)
      })

      .patch('/predictions/:id', signedIn, idParam, json(Prediction), (c) => {
        const { id } = c.req.valid('param')
        const { text } = c.req.valid('json')
        db.transaction(() => {
          requirePhase('submit', 'Das Einreichen ist beendet.')
          const owned = db.get<{ text: string }>(
            'SELECT text FROM predictions WHERE id = ? AND user_id = ?',
            id,
            c.get('user').id,
          )
          if (!owned) throw fail(404, 'Diese Vorhersage gibt es nicht.')
          if (owned.text === text) return
          try {
            db.run('UPDATE predictions SET text = ? WHERE id = ?', text, id)
          } catch (error) {
            if (isUniqueViolation(error))
              throw fail(409, 'Genau das hat schon jemand vorhergesagt.')
            throw error
          }
          // Earlier votes were about different wording.
          db.run('DELETE FROM reviews WHERE prediction_id = ?', id)
        })
        return c.json({ ok: true })
      })

      .delete('/predictions/:id', signedIn, idParam, (c) => {
        requirePhase('submit', 'Das Einreichen ist beendet.')
        const { changes } = db.run(
          'DELETE FROM predictions WHERE id = ? AND user_id = ?',
          c.req.valid('param').id,
          c.get('user').id,
        )
        if (!changes) throw fail(404, 'Diese Vorhersage gibt es nicht.')
        return c.json({ ok: true })
      })

      // Everyone votes on everything. Alphabetical order mixes the authors.
      .get('/reviews', signedIn, (c) => {
        requireNotDealt()
        const userId = c.get('user').id
        return c.json(
          db.all<{
            id: number
            text: string
            author: string
            mine: 0 | 1
            vote: 0 | 1 | null
            approvals: number
            rejections: number
          }>(
            `SELECT p.id, p.text, u.name AS author, p.user_id = ? AS mine, r.approve AS vote,
             p.approvals, p.rejections
           FROM tallied p JOIN users u ON u.id = p.user_id
           LEFT JOIN reviews r ON r.prediction_id = p.id AND r.user_id = ?
           ORDER BY p.text`,
            userId,
            userId,
          ),
        )
      })

      .put('/reviews/:id', signedIn, idParam, json(z.object({ approve: z.boolean() })), (c) => {
        const { id } = c.req.valid('param')
        const userId = c.get('user').id
        requireNotDealt()
        if (!db.get('SELECT id FROM predictions WHERE id = ?', id)) {
          throw fail(404, 'Diese Vorhersage gibt es nicht.')
        }
        db.run(
          `INSERT INTO reviews (prediction_id, user_id, approve) VALUES (?, ?, ?)
         ON CONFLICT DO UPDATE SET approve = excluded.approve`,
          id,
          userId,
          c.req.valid('json').approve ? 1 : 0,
        )
        return c.json({ ok: true })
      })

      .get('/cards', signedIn, (c) => {
        requirePhase('play', 'Die Karten sind noch nicht ausgeteilt.')
        const predictions = db.all<{
          id: number
          text: string
          author: string
          calledAt: number | null
        }>(
          `SELECT p.id, p.text, u.name AS author, p.called_at AS calledAt
         FROM tallied p JOIN users u ON u.id = p.user_id WHERE p.approved ORDER BY p.text`,
        )
        const cells = db.all<{
          userId: number
          name: string
          position: number
          predictionId: number
        }>(
          `SELECT u.id AS userId, u.name, c.position, c.prediction_id AS predictionId
         FROM card_cells c JOIN users u ON u.id = c.user_id ORDER BY u.id`,
        )
        const cards = new Map<number, { userId: number; name: string; cells: (number | null)[] }>()
        for (const { userId, name, position, predictionId } of cells) {
          const card = cards.get(userId) ?? { userId, name, cells: Array(CARD_CELLS).fill(null) }
          card.cells[position] = predictionId
          cards.set(userId, card)
        }
        return c.json({ predictions, cards: [...cards.values()] })
      })

      .put(
        '/host/called/:id',
        signedIn,
        hostOnly,
        idParam,
        json(z.object({ called: z.boolean() })),
        (c) => {
          requirePhase('play', 'Die Karten sind noch nicht ausgeteilt.')
          const { changes } = db.run(
            `UPDATE predictions SET called_at = CASE WHEN ? THEN COALESCE(called_at, ?) END
           WHERE id = ? AND id IN (SELECT id FROM tallied WHERE approved)`,
            c.req.valid('json').called ? 1 : 0,
            Date.now(),
            c.req.valid('param').id,
          )
          if (!changes) throw fail(404, 'Diese Vorhersage ist nicht im Spiel.')
          return c.json({ ok: true })
        },
      )

      .delete('/host/predictions/:id', signedIn, hostOnly, idParam, (c) => {
        requireNotDealt()
        const { changes } = db.run('DELETE FROM predictions WHERE id = ?', c.req.valid('param').id)
        if (!changes) throw fail(404, 'Diese Vorhersage gibt es nicht.')
        return c.json({ ok: true })
      })

      .get('/host/players', signedIn, hostOnly, (c) =>
        c.json(
          db.all<{ id: number; name: string; blocked: number }>(
            'SELECT id, name, blocked FROM users WHERE id != ? ORDER BY name',
            c.get('user').id,
          ),
        ),
      )

      // Also deletes their predictions and votes, which is only safe before cards exist.
      .delete('/host/players/:id', signedIn, hostOnly, idParam, (c) => {
        const { id } = c.req.valid('param')
        db.transaction(() => {
          if (phase() === 'play') {
            throw fail(
              409,
              'Die Vorhersagen dieses Kontos sind schon auf Karten. Sperr es stattdessen.',
            )
          }
          requireOtherPlayer(id, c.get('user'))
          db.run('DELETE FROM users WHERE id = ?', id)
        })
        return c.json({ ok: true })
      })

      .put(
        '/host/players/:id/blocked',
        signedIn,
        hostOnly,
        idParam,
        json(z.object({ blocked: z.boolean() })),
        (c) => {
          const { id } = c.req.valid('param')
          const { blocked } = c.req.valid('json')
          db.transaction(() => {
            requirePhase('play', 'Vor dem Austeilen kannst du das Konto stattdessen entfernen.')
            requireOtherPlayer(id, c.get('user'))
            db.run('UPDATE users SET blocked = ? WHERE id = ?', blocked ? 1 : 0, id)
            if (blocked) db.run('DELETE FROM sessions WHERE user_id = ?', id)
          })
          return c.json({ ok: true })
        },
      )

      .post('/host/players/:id/password', signedIn, hostOnly, idParam, async (c) => {
        const { id } = c.req.valid('param')
        const password = randomBytes(6).toString('hex')
        const passwordHash = await hashPassword(password)
        db.transaction(() => {
          requireOtherPlayer(id, c.get('user'))
          db.run('UPDATE users SET password_hash = ? WHERE id = ?', passwordHash, id)
          db.run('DELETE FROM sessions WHERE user_id = ?', id)
        })
        failedLogins.delete(id)
        return c.json({ password })
      })

      .post(
        '/host/phase',
        signedIn,
        hostOnly,
        json(z.object({ phase: z.enum(['submit', 'review', 'play']) })),
        (c) => {
          const next = c.req.valid('json').phase
          db.transaction(() => {
            const current = phase()
            if (current === 'play')
              throw fail(409, 'Die Karten sind ausgeteilt. Es gibt kein Zurück.')
            if (next === 'play') dealCards()
            db.run('UPDATE game SET phase = ?', next)
          })
          return c.json({ ok: true })
        },
      )
  )
}

export type AppType = ReturnType<typeof createApp>
