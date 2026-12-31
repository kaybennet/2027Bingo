import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import {
  DynamoDBClient,
  type DynamoDBClientConfig,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb'
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import type { Saved, Store } from './game.ts'
import { changes, fromRows, GAME_ROW, type Row, toRows } from './rows.ts'

export function memoryStore(): Store {
  let current: Saved | null = null
  return {
    load: async () => structuredClone(current),
    async save(saved) {
      if ((current?.version ?? 0) !== saved.version - 1) return false
      current = structuredClone(saved)
      return true
    },
  }
}

/** One JSON file, for playing locally without AWS. */
export function fileStore(path: string): Store {
  const read = (): Saved | null =>
    existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Saved) : null
  return {
    load: async () => read(),
    async save(saved) {
      if ((read()?.version ?? 0) !== saved.version - 1) return false
      mkdirSync(dirname(path), { recursive: true })
      // Renaming means a crash can't leave a half-written file behind.
      writeFileSync(`${path}.tmp`, JSON.stringify(saved))
      renameSync(`${path}.tmp`, path)
      return true
    },
  }
}

/** Vercel reserves the usual AWS_* names, so there the key has its own; elsewhere the AWS CLI login is used. */
function clientConfig(): DynamoDBClientConfig {
  const { BINGO_AWS_REGION, BINGO_AWS_ACCESS_KEY_ID, BINGO_AWS_SECRET_ACCESS_KEY } = process.env
  return {
    ...(BINGO_AWS_REGION && { region: BINGO_AWS_REGION }),
    ...(BINGO_AWS_ACCESS_KEY_ID &&
      BINGO_AWS_SECRET_ACCESS_KEY && {
        credentials: {
          accessKeyId: BINGO_AWS_ACCESS_KEY_ID,
          secretAccessKey: BINGO_AWS_SECRET_ACCESS_KEY,
        },
      }),
  }
}

// DynamoDB's limits for one transaction and one batch.
const MAX_TRANSACTION = 100
const MAX_BATCH = 25
// A read can overlap with a save, so even a matching version is only trusted for a while.
const MAX_CACHE_MS = 30_000

/** A table of rows (see rows.ts) whose partition key is the string `id`. */
export function dynamoStore(table: string, client = new DynamoDBClient(clientConfig())): Store {
  const db = DynamoDBDocumentClient.from(client)
  // Browsers ask every few seconds, but the game rarely changes. Comparing the version costs a
  // fraction of reading every row, which keeps the table within its fixed capacity.
  let cached: { saved: Saved; at: number } | null = null

  return {
    async load(fresh) {
      // The version is read first: if anything changes after that, saving fails and starts over.
      const { Item: game } = await db.send(
        new GetCommand({ TableName: table, Key: { id: GAME_ROW }, ConsistentRead: true }),
      )
      if (!game) return null
      const recent = cached && Date.now() - cached.at < MAX_CACHE_MS ? cached.saved : null
      if (!fresh && recent?.version === game.version) {
        return structuredClone(recent)
      }
      const rows: Row[] = []
      let next: Record<string, unknown> | undefined
      do {
        const page = await db.send(
          new ScanCommand({ TableName: table, ConsistentRead: true, ExclusiveStartKey: next }),
        )
        rows.push(...((page.Items ?? []) as Row[]))
        next = page.LastEvaluatedKey
      } while (next)
      const saved = fromRows(game as Row, rows)
      cached = { saved: structuredClone(saved), at: Date.now() }
      return saved
    },

    async save(saved, previous) {
      const { puts, deletes, leftovers } = changes(toRows(previous), toRows(saved))
      if (puts.length + deletes.length > MAX_TRANSACTION) {
        throw new Error('Too many rows would change at once.')
      }
      try {
        await db.send(
          new TransactWriteCommand({
            TransactItems: [
              ...puts.map((row) => ({
                Put: {
                  TableName: table,
                  Item: row,
                  ...(row.id === GAME_ROW && {
                    ConditionExpression: 'attribute_not_exists(id) OR version = :previous',
                    ExpressionAttributeValues: { ':previous': previous.version },
                  }),
                },
              })),
              ...deletes.map((id) => ({ Delete: { TableName: table, Key: { id } } })),
            ],
          }),
        )
      } catch (error) {
        const outrun =
          error instanceof TransactionCanceledException &&
          error.CancellationReasons?.some(
            ({ Code }) => Code === 'ConditionalCheckFailed' || Code === 'TransactionConflict',
          )
        if (outrun) return false
        throw error
      }
      for (let i = 0; i < leftovers.length; i += MAX_BATCH) {
        const batch = leftovers.slice(i, i + MAX_BATCH)
        await db.send(
          new BatchWriteCommand({
            RequestItems: { [table]: batch.map((id) => ({ DeleteRequest: { Key: { id } } })) },
          }),
        )
      }
      return true
    },
  }
}

/** DATA_PATH picks a local file, DYNAMODB_TABLE the real database. */
export function storeFromEnv(): Store {
  const { DATA_PATH, DYNAMODB_TABLE } = process.env
  if (DYNAMODB_TABLE && !DATA_PATH) return dynamoStore(DYNAMODB_TABLE)
  // Files written on Vercel vanish, so a missing setting must not go unnoticed.
  if (process.env.VERCEL) throw new Error('DYNAMODB_TABLE is not set.')
  return fileStore(DATA_PATH ?? 'data/game.json')
}
