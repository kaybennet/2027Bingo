import { parseArgs } from 'node:util'
import { hashPassword } from './auth.ts'
import { endSessions, openGame, sameText } from './game.ts'
import { storeFromEnv } from './store.ts'

const [name, password] = parseArgs({ allowPositionals: true }).positionals
if (!name || !password || password.length < 8) {
  console.error('Usage: npm run reset-password -- "<name>" "<new password, 8+ characters>"')
  process.exit(1)
}

const passwordHash = await hashPassword(password)
const found = await openGame(storeFromEnv()).change((state) => {
  const user = state.users.find((u) => sameText(u.name, name))
  if (!user) return false
  user.passwordHash = passwordHash
  endSessions(state, user.id)
  delete state.failedLogins[user.id]
  return true
})
if (!found) {
  console.error(`No player called "${name}".`)
  process.exit(1)
}
console.log(`Password changed for ${name}. Their old logins no longer work.`)
