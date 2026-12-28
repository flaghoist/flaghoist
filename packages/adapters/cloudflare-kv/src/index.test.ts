import {
  testAuditStorage,
  testRecordStorage,
  testStorageAdapter,
  testWebhookStorage,
} from '@flaghoist/adapter-conformance'
import { createFlag } from '@flaghoist/core'
import { describe, expect, it } from 'vitest'
import { cloudflareKV, type KVNamespaceLike } from './index'

/**
 * An in-memory stand-in for a Cloudflare KV namespace, with helpers to inspect raw storage. Like
 * real KV, `list()` returns each key's metadata alongside its name.
 */
class FakeKV implements KVNamespaceLike {
  private store = new Map<string, { value: string; metadata?: unknown }>()
  readonly reads: string[] = []

  constructor(private readonly pageSize = 1000) {}

  async get(key: string): Promise<string | null> {
    this.reads.push(key)
    return this.store.get(key)?.value ?? null
  }
  async put(key: string, value: string, options?: { metadata?: unknown }): Promise<void> {
    this.store.set(key, { value, metadata: options?.metadata })
  }
  async delete(key: string): Promise<void> {
    this.store.delete(key)
  }
  async list(options?: { prefix?: string; cursor?: string; limit?: number }) {
    const prefix = options?.prefix ?? ''
    // Real KV returns keys in ascending order, which audit history relies on.
    const all = [...this.store.entries()]
      .filter(([k]) => k.startsWith(prefix))
      .sort(([a], [b]) => (a < b ? -1 : 1))
    const start = options?.cursor ? Number(options.cursor) : 0
    const end = start + this.pageSize
    const keys = all
      .slice(start, end)
      .map(([name, entry]) =>
        entry.metadata === undefined ? { name } : { name, metadata: entry.metadata },
      )
    if (end >= all.length) return { keys, list_complete: true }
    return { keys, list_complete: false, cursor: String(end) }
  }

  raw(key: string): string | undefined {
    return this.store.get(key)?.value
  }
  seedRaw(key: string, value: string): void {
    this.store.set(key, { value })
  }
}

testStorageAdapter('cloudflare-kv', () => cloudflareKV(new FakeKV()))
testAuditStorage('cloudflare-kv', () => cloudflareKV(new FakeKV()))
testAuditStorage('cloudflare-kv (paged listing)', () => cloudflareKV(new FakeKV(2)))
testWebhookStorage('cloudflare-kv', () => cloudflareKV(new FakeKV()))
testRecordStorage('cloudflare-kv', () => cloudflareKV(new FakeKV()))
testRecordStorage('cloudflare-kv (paged listing)', () => cloudflareKV(new FakeKV(2)))

describe('cloudflareKV — specifics', () => {
  it('writes the flag key as given, with no prefix by default', async () => {
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv)
    await adapter.put('checkout', createFlag({ key: 'checkout', enabled: true }))
    // The key in KV is the key you chose, so browsing the namespace shows what you expect.
    expect(kv.raw('checkout')).toBeDefined()
    expect(kv.raw('flag:checkout')).toBeUndefined()
  })

  it('namespaces keys when a prefix is supplied', async () => {
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv, { prefix: 'flag:' })
    await adapter.put('checkout', createFlag({ key: 'checkout', enabled: true }))
    expect(kv.raw('flag:checkout')).toBeDefined()
    expect(kv.raw('checkout')).toBeUndefined()
  })

  it('supports a custom prefix', async () => {
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv, { prefix: 'ff/' })
    await adapter.put('k', createFlag({ key: 'k' }))
    expect(kv.raw('ff/k')).toBeDefined()
  })

  it('validates on read: malformed JSON or bad shape yields null and is skipped by list', async () => {
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv)
    kv.seedRaw('flag:broken', '{ not valid json')
    kv.seedRaw('flag:bad-shape', JSON.stringify({ nonsense: true }))
    await adapter.put('good', createFlag({ key: 'good', enabled: true }))

    expect(await adapter.get('broken')).toBeNull()
    expect(await adapter.get('bad-shape')).toBeNull()
    const keys = (await adapter.list()).map((f) => f.key)
    expect(keys).toEqual(['good'])
  })

  it('ignores keys outside the prefix when one is supplied', async () => {
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv, { prefix: 'flag:' })
    kv.seedRaw('other:thing', JSON.stringify({ key: 'thing', enabled: true }))
    await adapter.put('mine', createFlag({ key: 'mine' }))
    const keys = (await adapter.list()).map((f) => f.key)
    expect(keys).toEqual(['mine'])
  })

  it('skips foreign keys when listing an unprefixed namespace', async () => {
    // With no prefix, list sees every key in the namespace. Anything that is not a flag fails to
    // parse and is dropped rather than surfacing as a broken row, so sharing a namespace degrades
    // instead of breaking. It still costs a read per foreign key, which is why the prefix exists.
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv)
    kv.seedRaw('someone-elses-cache-entry', 'not json at all')
    kv.seedRaw('another:thing', JSON.stringify({ nothing: 'flag shaped' }))
    await adapter.put('mine', createFlag({ key: 'mine' }))
    const keys = (await adapter.list()).map((f) => f.key)
    expect(keys).toEqual(['mine'])
  })

  it('pages through a large key set via the cursor', async () => {
    const kv = new FakeKV(2) // a tiny page size forces multiple list() round trips
    const adapter = cloudflareKV(kv)
    for (const key of ['a', 'b', 'c', 'd', 'e']) {
      await adapter.put(key, createFlag({ key }))
    }
    const keys = (await adapter.list()).map((f) => f.key).sort()
    expect(keys).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('stores records as <recordPrefix><collection>:<id>, configurable', async () => {
    const kv = new FakeKV()
    await cloudflareKV(kv).putRecord!('users', 'u1', { a: 1 })
    expect(kv.raw('record:users:u1')).toBeDefined()

    await cloudflareKV(kv, { recordPrefix: 'rec/' }).putRecord!('users', 'u2', { a: 2 })
    expect(kv.raw('rec/users:u2')).toBeDefined()
  })

  it('does not spend a read on record or webhook keys when listing unprefixed flags', async () => {
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv)
    await adapter.put('checkout', createFlag({ key: 'checkout' }))
    for (let i = 0; i < 5; i++) await adapter.putRecord!('sessions', `s${i}`, { i })
    await adapter.putWebhook!('wh1', {
      id: 'wh1',
      url: 'https://example.com/hook',
      secret: 's',
      events: ['flag.created'],
      enabled: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    })

    kv.reads.length = 0
    expect((await adapter.list()).map((f) => f.key)).toEqual(['checkout'])
    expect(kv.reads).toEqual(['checkout'])
  })

  it('ignores a raw value under a record key that is not a record envelope', async () => {
    const kv = new FakeKV()
    kv.seedRaw('record:users:u1', JSON.stringify({ tampered: true }))
    const adapter = cloudflareKV(kv)
    expect(await adapter.getRecord!('users', 'u1')).toBeNull()
    expect(await adapter.listRecords!('users')).toEqual([])
  })
})

describe('cloudflareKV audit history', () => {
  const entry = (n: number, extra = {}) => ({
    id: `e${n}`,
    timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(),
    action: 'update' as const,
    flagKey: 'checkout',
    actor: 'ada@example.com',
    ...extra,
  })

  it('reads only the entries on the requested page', async () => {
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv)
    for (let n = 0; n < 5; n++) await adapter.appendAudit!(entry(n))

    kv.reads.length = 0
    const page = await adapter.listAudit!({ flagKey: 'checkout', limit: 2 })
    expect(page.total).toBe(5)
    expect(kv.reads).toHaveLength(2)
  })

  it('still filters an entry whose fields are too large for key metadata', async () => {
    const adapter = cloudflareKV(new FakeKV())
    const flagKey = 'k'.repeat(2000)
    await adapter.appendAudit!(entry(1, { flagKey }))
    expect((await adapter.listAudit!({ flagKey })).total).toBe(1)
    expect((await adapter.listAudit!({ flagKey: 'other' })).total).toBe(0)
  })

  it('does not spend a read on audit keys when listing unprefixed flags', async () => {
    const kv = new FakeKV()
    const adapter = cloudflareKV(kv)
    await adapter.put('checkout', createFlag({ key: 'checkout' }))
    await adapter.appendAudit!(entry(1))

    kv.reads.length = 0
    await adapter.list()
    expect(kv.reads).toEqual(['checkout'])
  })
})
