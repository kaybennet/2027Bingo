// Vercel runs this for every /api request (see vercel.json).
import { createApp } from '../server/app.ts'
import { openGame } from '../server/game.ts'
import { storeFromEnv } from '../server/store.ts'

const app = createApp(openGame(storeFromEnv()), { inviteCode: process.env.INVITE_CODE?.trim() })

const handle = (request: Request) => app.fetch(request)

export const GET = handle
export const POST = handle
export const PUT = handle
export const PATCH = handle
export const DELETE = handle
