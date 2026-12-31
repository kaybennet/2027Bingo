import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import {
  ConditionalCheckFailedException,
  DynamoDBClient,
  type DynamoDBClientConfig,
} from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb'
import type { Saved, Store } from './game.ts'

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

const KEY = { id: 'game' }

/** One item in a table whose partition key is the string `id`. */
export function dynamoStore(table: string, client = new DynamoDBClient(clientConfig())): Store {
  const db = DynamoDBDocumentClient.from(client)
  const get = async () =>
    (await db.send(new GetCommand({ TableName: table, Key: KEY, ConsistentRead: true }))).Item as
      | (Saved & { writeId: string })
      | undefined
  return {
    async load() {
      const item = await get()
      return item ? { state: item.state, version: item.version } : null
    },
    async save({ state, version }) {
      const writeId = randomUUID()
      try {
        await db.send(
          new PutCommand({
            TableName: table,
            Item: { ...KEY, state, version, writeId },
            ConditionExpression: 'attribute_not_exists(id) OR version = :previous',
            ExpressionAttributeValues: { ':previous': version - 1 },
          }),
        )
        return true
      } catch (error) {
        if (!(error instanceof ConditionalCheckFailedException)) throw error
        // If the reply to a successful save got lost, the SDK's retry fails on our own version.
        return (await get())?.writeId === writeId
      }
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
