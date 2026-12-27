import { parseArgs } from 'node:util'
import { hashPassword } from './auth.ts'
import { DB_PATH, openDb } from './db.ts'

const [name, password] = parseArgs({ allowPositionals: true }).positionals
if (!name || !password || password.length < 8) {
  console.error('Usage: npm run reset-password -- "<name>" "<new password, 8+ characters>"')
  process.exit(1)
}

const db = openDb(DB_PATH)
const user = db.get<{ id: number }>('SELECT id FROM users WHERE name = ?', name)
if (!user) {
  console.error(`No player called "${name}" in ${DB_PATH}.`)
  process.exit(1)
}
db.run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(password), user.id)
db.run('DELETE FROM sessions WHERE user_id = ?', user.id)
console.log(`Password changed for ${name}. Their old logins no longer work.`)
