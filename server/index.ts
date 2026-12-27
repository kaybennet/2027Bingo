import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { createApp } from './app.ts'
import { DB_PATH, openDb } from './db.ts'

const app = new Hono()
  .route('/', createApp(openDb(DB_PATH)))
  .all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))
  // The built site. In development Vite serves it instead and proxies /api here.
  .use(serveStatic({ root: './dist' }))
  .get('*', serveStatic({ path: './dist/index.html' }))

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) }, ({ port }) =>
  console.log(`Bingo server on http://localhost:${port}`),
)
