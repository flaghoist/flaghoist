import {
  testAuditStorage,
  testRecordStorage,
  testStorageAdapter,
  testWebhookStorage,
} from '@flaghoist/adapter-conformance'
import { createFlag } from '@flaghoist/core'
import { describe, expect, it } from 'vitest'
import { redisAdapter, type RedisClientLike } from '../src/index'

/** An in-memory stand-in for a Redis hash client (ioredis-style lowercase commands). */
class FakeRedis implements RedisClientLike {
  private hashes = new Map<string, Map<string, string>>()

  private lists = new Map<string, string[]>()

  async lpush(key: string, value: string): Promise<number> {
    const list = [value, ...(this.lists.get(key) ?? [])]
    this.lists.set(key, list)
    return list.length
  }
  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    const list = this.lists.get(key) ?? []
    return list.slice(start, stop === -1 ? undefined : stop + 1)
  }

  private hash(key: string): Map<string, string> {
    let h = this.hashes.get(key)
    if (!h) {
      h = new Map()
      this.hashes.set(key, h)
    }
    return h
  }

  async hget(key: string, field: string): Promise<string | null> {
    return this.hash(key).get(field) ?? null
  }
  async hset(key: string, field: string, value: string): Promise<number> {
    this.hash(key).set(field, value)
    return 1
  }
  async hdel(key: string, field: string): Promise<number> {
    return this.hash(key).delete(field) ? 1 : 0
  }
  async hgetall(key: string): Promise<Record<string, string>> {
    return Object.fromEntries(this.hash(key))
  }
}

/** Like FakeRedis, but hands values back already JSON-parsed, the way Upstash's client does. */
class FakeUpstash extends FakeRedis {
  override async hget(key: string, field: string): Promise<string | null> {
    const raw = await super.hget(key, field)
    return raw === null ? null : (JSON.parse(raw) as string)
  }
  override async hgetall(key: string): Promise<Record<string, string>> {
    const all = await super.hgetall(key)
    return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, JSON.parse(v) as string]))
  }
}

testStorageAdapter('redis', () => redisAdapter(new FakeRedis()))
testAuditStorage('redis', () => redisAdapter(new FakeRedis()))
testWebhookStorage('redis', () => redisAdapter(new FakeRedis()))
testRecordStorage('redis', () => redisAdapter(new FakeRedis()))
testRecordStorage('redis (Upstash-style client)', () => redisAdapter(new FakeUpstash()))

describe('redisAdapter — specifics', () => {
  it('stores all flags under a single configurable hash key', async () => {
    const client = new FakeRedis()
    const adapter = redisAdapter(client, { hashKey: 'ff:custom' })
    await adapter.put('a', createFlag({ key: 'a', enabled: true }))
    expect(await client.hget('ff:custom', 'a')).toBeTypeOf('string')
    expect(await client.hget('flaghoist:flags', 'a')).toBeNull()
  })

  it('tolerates a client that auto-deserializes JSON (Upstash-style)', async () => {
    // Upstash returns already-parsed objects rather than JSON strings.
    const store = new Map<string, string>()
    const upstashish: RedisClientLike = {
      hget: async (_key, field) => {
        const raw = store.get(field)
        return raw ? JSON.parse(raw) : null
      },
      hset: async (_key, field, value) => {
        store.set(field, value)
        return 1
      },
      hdel: async (_key, field) => (store.delete(field) ? 1 : 0),
      hgetall: async () => Object.fromEntries([...store].map(([k, v]) => [k, JSON.parse(v)])),
    }

    const adapter = redisAdapter(upstashish)
    await adapter.put(
      'checkout',
      createFlag({ key: 'checkout', enabled: true, rollout: { percentage: 100 } }),
    )
    expect((await adapter.get('checkout'))?.enabled).toBe(true)
    expect(await adapter.list()).toHaveLength(1)
  })

  it('validates on read: corrupt entries are skipped by list', async () => {
    const client = new FakeRedis()
    await client.hset('flaghoist:flags', 'broken', '{ not json')
    const adapter = redisAdapter(client)
    await adapter.put('good', createFlag({ key: 'good', enabled: true }))
    expect(await adapter.get('broken')).toBeNull()
    expect((await adapter.list()).map((f) => f.key)).toEqual(['good'])
  })

  it('gives each record collection its own hash under a configurable prefix', async () => {
    const client = new FakeRedis()
    await redisAdapter(client).putRecord!('users', 'u1', { a: 1 })
    expect(await client.hget('flaghoist:records:users', 'u1')).toBeTypeOf('string')

    await redisAdapter(client, { recordHashPrefix: 'app:rec:' }).putRecord!('users', 'u2', {})
    expect(await client.hget('app:rec:users', 'u2')).toBeTypeOf('string')
  })
})

describe('redisAdapter audit history', () => {
  it('is left to the server when the client has no list commands', () => {
    const hashOnly: RedisClientLike = {
      hget: async () => null,
      hset: async () => 1,
      hdel: async () => 0,
      hgetall: async () => ({}),
    }
    expect(redisAdapter(hashOnly).appendAudit).toBeUndefined()
    expect(redisAdapter(hashOnly).listAudit).toBeUndefined()
  })
})
