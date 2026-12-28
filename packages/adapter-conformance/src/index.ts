import {
  createFlag,
  type AuditEntry,
  type StorageAdapter,
  type WebhookEndpoint,
} from '@flaghoist/core'
import { beforeEach, describe, expect, it } from 'vitest'

/**
 * The shared conformance suite every Flaghoist StorageAdapter must pass. Call it from an
 * adapter's test file with a factory that produces a fresh, empty adapter. This is the
 * executable contract behind "bring your own DB": a new adapter proves itself by passing it.
 *
 * @example
 *   testStorageAdapter('my-db', () => myDbAdapter(freshConnection()))
 */
export function testStorageAdapter(
  name: string,
  factory: () => StorageAdapter | Promise<StorageAdapter>,
): void {
  describe(`StorageAdapter conformance: ${name}`, () => {
    let adapter: StorageAdapter

    beforeEach(async () => {
      adapter = await factory()
    })

    it('returns null for a missing key', async () => {
      expect(await adapter.get('missing')).toBeNull()
    })

    it('stores and retrieves a flag', async () => {
      const flag = createFlag({ key: 'checkout', enabled: true, rollout: { percentage: 100 } })
      await adapter.put('checkout', flag)
      const got = await adapter.get('checkout')
      expect(got?.key).toBe('checkout')
      expect(got?.enabled).toBe(true)
      expect(got?.rollout.percentage).toBe(100)
    })

    it('overwrites an existing key', async () => {
      await adapter.put('k', createFlag({ key: 'k', enabled: false }))
      await adapter.put('k', createFlag({ key: 'k', enabled: true, rollout: { percentage: 50 } }))
      const got = await adapter.get('k')
      expect(got?.enabled).toBe(true)
      expect(got?.rollout.percentage).toBe(50)
    })

    it('deletes a flag', async () => {
      await adapter.put('k', createFlag({ key: 'k' }))
      await adapter.delete('k')
      expect(await adapter.get('k')).toBeNull()
    })

    it('treats deleting a missing key as a no-op', async () => {
      await expect(adapter.delete('nope')).resolves.toBeUndefined()
    })

    it('lists all stored flags', async () => {
      await adapter.put('a', createFlag({ key: 'a' }))
      await adapter.put('b', createFlag({ key: 'b' }))
      await adapter.put('c', createFlag({ key: 'c' }))
      const keys = (await adapter.list()).map((f) => f.key).sort()
      expect(keys).toEqual(['a', 'b', 'c'])
    })

    it('returns an empty list when nothing is stored', async () => {
      expect(await adapter.list()).toEqual([])
    })

    it('reflects deletions in list', async () => {
      await adapter.put('a', createFlag({ key: 'a' }))
      await adapter.put('b', createFlag({ key: 'b' }))
      await adapter.delete('a')
      const keys = (await adapter.list()).map((f) => f.key)
      expect(keys).toEqual(['b'])
    })

    it('returns independent copies — mutating a result does not affect the store', async () => {
      await adapter.put('k', createFlag({ key: 'k', enabled: true, rollout: { percentage: 100 } }))
      const first = await adapter.get('k')
      if (first) first.enabled = false
      const second = await adapter.get('k')
      expect(second?.enabled).toBe(true)
    })

    it('preserves the full flag shape through a round trip, including rules', async () => {
      const flag = createFlag({
        key: 'checkout',
        enabled: true,
        rollout: { percentage: 40 },
        description: 'Redesigned checkout',
        rules: [
          {
            description: 'beta cohort',
            conditions: [
              { attribute: 'plan', operator: 'eq', value: 'beta' },
              { attribute: 'country', operator: 'in', value: ['NG', 'GH'] },
            ],
            result: { enabled: true, rollout: { percentage: 25 } },
          },
        ],
      })
      await adapter.put('checkout', flag)
      expect(await adapter.get('checkout')).toEqual(flag)
      const listed = (await adapter.list()).find((f) => f.key === 'checkout')
      expect(listed).toEqual(flag)
    })
  })
}

/**
 * Conformance suite for the optional webhook-persistence methods (`putWebhook`/`getWebhook`/
 * `deleteWebhook`/`listWebhooks`). These are not part of the required StorageAdapter interface
 * (a webhook store falls back to in-memory without them), so this is opt-in, separate from
 * `testStorageAdapter`: call it only from an adapter that implements webhook persistence.
 *
 * @example
 *   testWebhookStorage('my-db', () => myDbAdapter(freshConnection()))
 */
export function testWebhookStorage(
  name: string,
  factory: () => StorageAdapter | Promise<StorageAdapter>,
): void {
  describe(`StorageAdapter webhook persistence: ${name}`, () => {
    let adapter: Required<
      Pick<StorageAdapter, 'putWebhook' | 'getWebhook' | 'deleteWebhook' | 'listWebhooks'>
    >

    beforeEach(async () => {
      const a = await factory()
      if (!a.putWebhook || !a.getWebhook || !a.deleteWebhook || !a.listWebhooks) {
        throw new Error(`${name} does not implement webhook persistence`)
      }
      adapter = a as typeof adapter
    })

    const hook: WebhookEndpoint = {
      id: 'wh1',
      url: 'https://example.com/hook',
      secret: 'abc123',
      events: ['flag.created', 'flag.updated'],
      enabled: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }

    it('returns null for a missing webhook', async () => {
      expect(await adapter.getWebhook('missing')).toBeNull()
    })

    it('stores and retrieves a webhook', async () => {
      await adapter.putWebhook(hook.id, hook)
      const got = await adapter.getWebhook(hook.id)
      expect(got).toEqual(hook)
    })

    it('overwrites an existing webhook', async () => {
      await adapter.putWebhook(hook.id, hook)
      const updated = { ...hook, url: 'https://new.example.com', enabled: false }
      await adapter.putWebhook(hook.id, updated)
      const got = await adapter.getWebhook(hook.id)
      expect(got?.url).toBe('https://new.example.com')
      expect(got?.enabled).toBe(false)
    })

    it('deletes a webhook', async () => {
      await adapter.putWebhook(hook.id, hook)
      await adapter.deleteWebhook(hook.id)
      expect(await adapter.getWebhook(hook.id)).toBeNull()
    })

    it('lists all webhooks', async () => {
      const hook2: WebhookEndpoint = { ...hook, id: 'wh2', url: 'https://b.example.com' }
      await adapter.putWebhook(hook.id, hook)
      await adapter.putWebhook(hook2.id, hook2)
      const ids = (await adapter.listWebhooks()).map((w) => w.id).sort()
      expect(ids).toEqual(['wh1', 'wh2'])
    })

    it('returns an empty list when no webhooks exist', async () => {
      expect(await adapter.listWebhooks()).toEqual([])
    })

    it('reflects deletions in the list', async () => {
      await adapter.putWebhook(hook.id, hook)
      await adapter.deleteWebhook(hook.id)
      expect(await adapter.listWebhooks()).toEqual([])
    })
  })
}

/**
 * Conformance suite for the optional generic record store (`getRecord`/`putRecord`/
 * `deleteRecord`/`listRecords`). Opt-in like `testWebhookStorage`: call it only from an adapter
 * that implements the record store.
 *
 * @example
 *   testRecordStorage('my-db', () => myDbAdapter(freshConnection()))
 */
export function testRecordStorage(
  name: string,
  factory: () => StorageAdapter | Promise<StorageAdapter>,
): void {
  describe(`StorageAdapter record store: ${name}`, () => {
    type RecordAdapter = StorageAdapter &
      Required<Pick<StorageAdapter, 'getRecord' | 'putRecord' | 'deleteRecord' | 'listRecords'>>
    let adapter: RecordAdapter

    beforeEach(async () => {
      const a = await factory()
      if (!a.getRecord || !a.putRecord || !a.deleteRecord || !a.listRecords) {
        throw new Error(`${name} does not implement the record store`)
      }
      adapter = a as RecordAdapter
    })

    const user = {
      id: 'u1',
      email: 'ada@example.com',
      role: 'editor',
      profile: { name: 'Ada', tags: ['a', 'b'] },
      active: true,
      count: 3,
    }

    it('returns null for a missing record', async () => {
      expect(await adapter.getRecord('users', 'missing')).toBeNull()
    })

    it('stores and retrieves a nested JSON value', async () => {
      await adapter.putRecord('users', 'u1', user)
      expect(await adapter.getRecord('users', 'u1')).toEqual(user)
    })

    it('overwrites an existing record', async () => {
      await adapter.putRecord('users', 'u1', user)
      await adapter.putRecord('users', 'u1', { ...user, role: 'viewer' })
      expect(await adapter.getRecord('users', 'u1')).toEqual({ ...user, role: 'viewer' })
    })

    it('deletes a record, and treats deleting a missing one as a no-op', async () => {
      await adapter.putRecord('users', 'u1', user)
      await adapter.deleteRecord('users', 'u1')
      expect(await adapter.getRecord('users', 'u1')).toBeNull()
      await expect(adapter.deleteRecord('users', 'nope')).resolves.toBeUndefined()
    })

    it('lists a collection as id and value pairs', async () => {
      await adapter.putRecord('users', 'u1', user)
      await adapter.putRecord('users', 'u2', { ...user, id: 'u2' })
      const listed = (await adapter.listRecords('users')).sort((a, b) => a.id.localeCompare(b.id))
      expect(listed).toEqual([
        { id: 'u1', value: user },
        { id: 'u2', value: { ...user, id: 'u2' } },
      ])
    })

    it('returns an empty list for an empty collection', async () => {
      expect(await adapter.listRecords('users')).toEqual([])
    })

    it('keeps collections apart, including ones that share a name prefix', async () => {
      await adapter.putRecord('users', 'x', { from: 'users' })
      await adapter.putRecord('users-email', 'x', { from: 'users-email' })
      expect(await adapter.getRecord('users', 'x')).toEqual({ from: 'users' })
      expect(await adapter.getRecord('users-email', 'x')).toEqual({ from: 'users-email' })
      expect((await adapter.listRecords('users')).map((r) => r.id)).toEqual(['x'])
      expect((await adapter.listRecords('users-email')).map((r) => r.id)).toEqual(['x'])
    })

    it('accepts ids containing separators and email punctuation', async () => {
      const ids = ['ada+test@example.com', 'a:b:c', 'path/like/id', 'with space']
      for (const id of ids) await adapter.putRecord('users-email', id, { id })
      for (const id of ids) expect(await adapter.getRecord('users-email', id)).toEqual({ id })
      const listed = (await adapter.listRecords('users-email')).map((r) => r.id).sort()
      expect(listed).toEqual([...ids].sort())
    })

    it('returns independent copies', async () => {
      await adapter.putRecord('users', 'u1', user)
      const first = (await adapter.getRecord('users', 'u1')) as typeof user
      first.role = 'owner'
      first.profile.tags.push('mutated')
      expect(await adapter.getRecord('users', 'u1')).toEqual(user)
    })

    it('never mixes records into the flag list, even flag-shaped ones', async () => {
      await adapter.put('real', createFlag({ key: 'real', enabled: true }))
      await adapter.putRecord('users', 'sneaky', {
        key: 'sneaky',
        enabled: true,
        rollout: { percentage: 100 },
      })
      expect((await adapter.list()).map((f) => f.key)).toEqual(['real'])
      expect(await adapter.get('sneaky')).toBeNull()
    })

    it('rejects an invalid collection name or record id', async () => {
      await expect(adapter.putRecord('Bad Name', 'x', {})).rejects.toThrow(/collection/)
      await expect(adapter.getRecord('users:evil', 'x')).rejects.toThrow(/collection/)
      await expect(adapter.putRecord('users', '', {})).rejects.toThrow(/record id/)
      await expect(adapter.putRecord('users', 'a\nb', {})).rejects.toThrow(/record id/)
    })
  })
}

/**
 * Conformance suite for the optional audit-history methods (`appendAudit`/`listAudit`). Opt-in like
 * `testWebhookStorage`: call it only from an adapter that persists audit history. Entries are
 * appended oldest first and must be listed newest first.
 */
export function testAuditStorage(
  name: string,
  factory: () => StorageAdapter | Promise<StorageAdapter>,
): void {
  describe(`StorageAdapter audit history: ${name}`, () => {
    type AuditAdapter = StorageAdapter & Required<Pick<StorageAdapter, 'appendAudit' | 'listAudit'>>
    let adapter: AuditAdapter

    beforeEach(async () => {
      const a = await factory()
      if (!a.appendAudit || !a.listAudit) {
        throw new Error(`${name} does not implement audit history`)
      }
      adapter = a as AuditAdapter
    })

    const entry = (n: number, extra: Partial<AuditEntry> = {}): AuditEntry => ({
      id: `e${n}`,
      timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(),
      action: 'update',
      flagKey: 'checkout',
      actor: 'ada@example.com',
      ...extra,
    })
    const signIn = (n: number): AuditEntry => ({
      id: `s${n}`,
      timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(),
      action: 'webhook.created',
      target: { type: 'webhook', id: 'wh1' },
      actor: 'ada@example.com',
    })
    const append = async (...entries: AuditEntry[]) => {
      for (const e of entries) await adapter.appendAudit(e)
    }
    const ids = async (options?: Parameters<AuditAdapter['listAudit']>[0]) =>
      (await adapter.listAudit(options)).entries.map((e) => e.id)

    it('returns an empty page when nothing is stored', async () => {
      expect(await adapter.listAudit()).toEqual({ entries: [], total: 0 })
    })

    it('round-trips a full entry', async () => {
      const full = entry(1, {
        previous: { enabled: false, rollout: { percentage: 0 } } as AuditEntry['previous'],
        current: { enabled: true, rollout: { percentage: 50 } } as AuditEntry['current'],
        changeDescription: 'half rollout',
        environment: 'staging',
      })
      await append(full)
      expect((await adapter.listAudit()).entries).toEqual([full])
    })

    it('lists newest first', async () => {
      await append(entry(1), signIn(2), entry(3))
      expect(await ids()).toEqual(['e3', 's2', 'e1'])
    })

    it('separates flag changes from security events', async () => {
      await append(entry(1), signIn(2), entry(3))
      expect(await ids({ category: 'flags' })).toEqual(['e3', 'e1'])
      expect(await ids({ category: 'security' })).toEqual(['s2'])
    })

    it('filters by flag key, action and environment', async () => {
      await append(
        entry(1, { environment: 'production' }),
        entry(2, { flagKey: 'search', environment: 'production' }),
        entry(3, { action: 'delete', environment: 'staging' }),
      )
      expect(await ids({ flagKey: 'search' })).toEqual(['e2'])
      expect(await ids({ action: 'delete' })).toEqual(['e3'])
      expect(await ids({ environment: 'production' })).toEqual(['e2', 'e1'])
      expect(await ids({ environment: 'production', flagKey: 'checkout' })).toEqual(['e1'])
    })

    it('pages with limit and offset, counting every match in total', async () => {
      await append(entry(1), entry(2), entry(3), entry(4), signIn(5))
      const page = await adapter.listAudit({ category: 'flags', limit: 2, offset: 1 })
      expect(page.entries.map((e) => e.id)).toEqual(['e3', 'e2'])
      expect(page.total).toBe(4)
    })

    it('returns 50 entries by default', async () => {
      for (let n = 0; n < 55; n++) await adapter.appendAudit(entry(n))
      const page = await adapter.listAudit()
      expect(page.entries).toHaveLength(50)
      expect(page.total).toBe(55)
    })

    it('never mixes audit entries into flags, webhooks or records', async () => {
      await adapter.put('real', createFlag({ key: 'real', enabled: true }))
      await append(entry(1), signIn(2))
      expect((await adapter.list()).map((f) => f.key)).toEqual(['real'])
      if (adapter.listWebhooks) expect(await adapter.listWebhooks()).toEqual([])
      if (adapter.listRecords) expect(await adapter.listRecords('users')).toEqual([])
    })
  })
}
