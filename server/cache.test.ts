import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryResponseCache } from './cache';

test('MemoryResponseCache stores entries with deterministic ETag and invalidates prefixes cleanly', () => {
  const cache = new MemoryResponseCache(3);
  const entryA = cache.set('products:all:', '{"products":[]}', 'application/json', 30_000);
  assert.ok(entryA.etag.startsWith('W/"'));
  assert.equal(cache.get('products:all:')?.body, '{"products":[]}');

  cache.set('products:websites:', '{"products":[1]}', 'application/json', 30_000);
  cache.set('settings:public', '{"ok":true}', 'application/json', 30_000);

  const removed = cache.invalidatePrefix('products:');
  assert.equal(removed, 2);
  assert.equal(cache.get('products:all:'), null);
  assert.equal(cache.get('settings:public')?.body, '{"ok":true}');

  // Enforce bounded capacity eviction
  cache.set('k2', 'v2', 'text/plain', 30_000);
  cache.set('k3', 'v3', 'text/plain', 30_000);
  cache.set('k4', 'v4', 'text/plain', 30_000);
  assert.equal(cache.size(), 3);
});
