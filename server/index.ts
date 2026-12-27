import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { createApp } from './app.ts'
import { DB_PATH, openDb } from './db.ts'

if (process.env.RAILWAY_ENVIRONMENT_ID && !process.env.RAILWAY_VOLUME_MOUNT_PATH) {
  console.error('No volume attached: every redeploy would erase the game. Attach one at /data.')
  process.exit(1)
}

const inviteCode = process.env.INVITE_CODE?.trim()
if (!inviteCode) console.warn('INVITE_CODE is not set, so anyone with the link can sign up.')

// Without this, Node ignores the stop signal when it is a container's main process.
process.on('SIGTERM', () => process.exit(0))

const app = new Hono()
  .route('/', createApp(openDb(DB_PATH), { inviteCode }))
  .all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))
  // The built site. In development Vite serves it instead and proxies /api here.
  .use(serveStatic({ root: './dist' }))
  .get('*', serveStatic({ path: './dist/index.html' }))

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) }, ({ port }) =>
  console.log(`Bingo server on http://localhost:${port}`),
)
