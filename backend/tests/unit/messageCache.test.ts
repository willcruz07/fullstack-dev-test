import type { firestore } from 'firebase-admin';
import {
  hashCacheKey,
  noopMessageCache,
  createFirestoreMessageCache,
} from '../../src/services/messageCache';

describe('hashCacheKey', () => {
  it('returns a stable 64-char hex sha256 digest for the same input', () => {
    const a = hashCacheKey('["birthday","mother"]');
    const b = hashCacheKey('["birthday","mother"]');

    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('returns different digests for different inputs', () => {
    expect(hashCacheKey('["birthday","mother"]')).not.toBe(
      hashCacheKey('["birthday","father"]'),
    );
  });
});

describe('noopMessageCache', () => {
  it('always misses on get', async () => {
    await expect(noopMessageCache.get('any-key')).resolves.toBeNull();
  });

  it('resolves silently on set', async () => {
    await expect(
      noopMessageCache.set('any-key', {
        occasion: 'birthday',
        relationship: 'mother',
        messages: ['a', 'b', 'c'],
      }),
    ).resolves.toBeUndefined();
  });
});

interface FakeDoc {
  exists: boolean;
  data: Record<string, unknown>;
}

function makeFakeFirestore(initialDocs: Record<string, FakeDoc> = {}) {
  const docs = { ...initialDocs };
  const setCalls: Array<{ id: string; data: Record<string, unknown> }> = [];
  const updateCalls: Array<{ id: string; data: Record<string, unknown> }> = [];

  const db = {
    collection: (name: string) => {
      expect(name).toBe('messageCache');
      return {
        doc: (id: string) => ({
          get: async () => ({
            exists: docs[id]?.exists ?? false,
            get: (field: string) => docs[id]?.data?.[field],
          }),
          set: async (data: Record<string, unknown>) => {
            setCalls.push({ id, data });
          },
          update: async (data: Record<string, unknown>) => {
            updateCalls.push({ id, data });
          },
        }),
      };
    },
  };

  return { db: db as unknown as firestore.Firestore, setCalls, updateCalls };
}

describe('createFirestoreMessageCache', () => {
  it('returns null on a cache miss', async () => {
    const { db } = makeFakeFirestore();
    const cache = createFirestoreMessageCache(db);

    await expect(cache.get('["birthday","mother"]')).resolves.toBeNull();
  });

  it('returns the cached messages on a cache hit and increments hitCount', async () => {
    const key = '["birthday","mother"]';
    const { db, updateCalls } = makeFakeFirestore({
      [hashCacheKey(key)]: {
        exists: true,
        data: { messages: ['a', 'b', 'c'], hitCount: 2 },
      },
    });
    const cache = createFirestoreMessageCache(db);

    const result = await cache.get(key);
    expect(result).toEqual(['a', 'b', 'c']);

    // hitCount increment is fire-and-forget; flush microtasks before asserting.
    await Promise.resolve();
    expect(updateCalls).toEqual([
      { id: hashCacheKey(key), data: { hitCount: 3 } },
    ]);
  });

  it('writes occasion, relationship, messages, createdAt and hitCount:0 on set', async () => {
    const key = '["birthday","mother"]';
    const { db, setCalls } = makeFakeFirestore();
    const cache = createFirestoreMessageCache(db);

    await cache.set(key, {
      occasion: 'birthday',
      relationship: 'mother',
      messages: ['a', 'b', 'c'],
    });

    expect(setCalls).toHaveLength(1);
    expect(setCalls[0].id).toBe(hashCacheKey(key));
    expect(setCalls[0].data).toMatchObject({
      occasion: 'birthday',
      relationship: 'mother',
      messages: ['a', 'b', 'c'],
      hitCount: 0,
    });
    expect(setCalls[0].data.createdAt).toBeInstanceOf(Date);
  });
});
