import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    is_host INTEGER NOT NULL DEFAULT 0,
    blocked INTEGER NOT NULL DEFAULT 0
  ) STRICT;

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS game (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    phase TEXT NOT NULL CHECK (phase IN ('submit', 'review', 'play'))
  ) STRICT;
  INSERT OR IGNORE INTO game (id, phase) VALUES (1, 'submit');

  CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL UNIQUE COLLATE NOCASE,
    called_at INTEGER
  ) STRICT;
  CREATE INDEX IF NOT EXISTS predictions_user ON predictions(user_id);

  CREATE TABLE IF NOT EXISTS reviews (
    prediction_id INTEGER NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    approve INTEGER NOT NULL CHECK (approve IN (0, 1)),
    PRIMARY KEY (prediction_id, user_id)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS card_cells (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 24),
    prediction_id INTEGER NOT NULL REFERENCES predictions(id),
    PRIMARY KEY (user_id, position),
    UNIQUE (user_id, prediction_id)
  ) STRICT;

  -- A prediction is approved once more reviewers accept than reject it.
  CREATE VIEW IF NOT EXISTS tallied AS
    SELECT p.*,
      COALESCE(SUM(r.approve), 0) AS approvals,
      COUNT(r.user_id) - COALESCE(SUM(r.approve), 0) AS rejections,
      COALESCE(SUM(r.approve), 0) * 2 > COUNT(r.user_id) AS approved
    FROM predictions p LEFT JOIN reviews r ON r.prediction_id = p.id
    GROUP BY p.id;
`

export type Db = ReturnType<typeof openDb>

export function openDb(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const sqlite = new DatabaseSync(path)
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;')
  sqlite.exec(SCHEMA)
  // Databases created before blocking existed lack this column.
  const columns = sqlite.prepare('PRAGMA table_info(users)').all()
  if (!columns.some((column) => column.name === 'blocked')) {
    sqlite.exec('ALTER TABLE users ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0')
  }

  type Param = string | number | null
  return {
    get: <T>(sql: string, ...params: Param[]) =>
      sqlite.prepare(sql).get(...params) as T | undefined,
    all: <T>(sql: string, ...params: Param[]) => sqlite.prepare(sql).all(...params) as T[],
    run: (sql: string, ...params: Param[]) => sqlite.prepare(sql).run(...params),
    transaction<T>(fn: () => T): T {
      sqlite.exec('BEGIN IMMEDIATE')
      try {
        const result = fn()
        sqlite.exec('COMMIT')
        return result
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
    close: () => sqlite.close(),
  }
}

// Railway sets the volume variable by itself once a volume is attached.
export const DB_PATH =
  process.env.DB_PATH ?? join(process.env.RAILWAY_VOLUME_MOUNT_PATH ?? 'data', 'bingo.db')
