// The API for local development. On Vercel, api/index.ts runs it instead.
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { openGame } from './game.ts'
import { storeFromEnv } from './store.ts'

const app = createApp(openGame(storeFromEnv()), { inviteCode: process.env.INVITE_CODE?.trim() })

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) }, ({ port }) =>
  console.log(`Bingo API on http://localhost:${port}`),
)
