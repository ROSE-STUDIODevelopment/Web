import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidSupabaseUrl, resolveConfiguredDriver } from './storage';

test('resolveConfiguredDriver defaults cleanly to sqlite and supports supabase/firebase', () => {
  assert.equal(resolveConfiguredDriver(undefined), 'sqlite');
  assert.equal(resolveConfiguredDriver(''), 'sqlite');
  assert.equal(resolveConfiguredDriver('SUPABASE'), 'supabase');
  assert.equal(resolveConfiguredDriver('firebase'), 'firebase');
  assert.equal(resolveConfiguredDriver('postgres-typo'), 'sqlite');
});

test('isValidSupabaseUrl accepts valid https project URLs and rejects invalid or insecure schemes', () => {
  assert.equal(isValidSupabaseUrl('https://abcdefg.supabase.co'), true);
  assert.equal(isValidSupabaseUrl('http://abcdefg.supabase.co'), false);
  assert.equal(isValidSupabaseUrl('javascript:alert(1)'), false);
  assert.equal(isValidSupabaseUrl(''), false);
});
