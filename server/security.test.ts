import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRateLimiter,
  isAllowedUpload,
  isImageExtension,
  isPrivateOrLocalHostname,
  isPublicExternalHttpsUrl,
  LoginLockoutTracker,
} from './security';

test('isAllowedUpload accepts safe media and archive types and blocks executable web files', () => {
  assert.equal(isAllowedUpload('plugin-v1.jar', 'application/java-archive'), true);
  assert.equal(isAllowedUpload('theme.zip', 'application/zip'), true);
  assert.equal(isAllowedUpload('cover.png', 'image/png'), true);
  assert.equal(isAllowedUpload('exploit.html', 'text/html'), false);
  assert.equal(isAllowedUpload('xss.svg', 'image/svg+xml'), false);
  assert.equal(isAllowedUpload('shell.php', 'application/x-httpd-php'), false);
  assert.equal(isAllowedUpload('noext', 'text/plain'), false);
});

test('isImageExtension identifies image extensions cleanly', () => {
  assert.equal(isImageExtension('preview.webp'), true);
  assert.equal(isImageExtension('archive.zip'), false);
});

test('SSRF guards block loopback, link-local metadata, and private IP ranges', () => {
  assert.equal(isPrivateOrLocalHostname('localhost'), true);
  assert.equal(isPrivateOrLocalHostname('127.0.0.1'), true);
  assert.equal(isPrivateOrLocalHostname('169.254.169.254'), true);
  assert.equal(isPrivateOrLocalHostname('10.0.0.5'), true);
  assert.equal(isPrivateOrLocalHostname('192.168.1.10'), true);
  assert.equal(isPrivateOrLocalHostname('172.16.0.1'), true);
  assert.equal(isPrivateOrLocalHostname('db.project.supabase.co'), false);

  assert.equal(isPublicExternalHttpsUrl('https://127.0.0.1/rest/v1'), false);
  assert.equal(isPublicExternalHttpsUrl('https://localhost/api'), false);
  assert.equal(isPublicExternalHttpsUrl('https://abcxyz.supabase.co'), true);
});

test('createRateLimiter enforces maxRequests and bounds memory cleanly', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 3, maxKeys: 5, keyPrefix: 'test' });
  assert.equal(limiter.check('1.1.1.1').allowed, true);
  assert.equal(limiter.check('1.1.1.1').allowed, true);
  assert.equal(limiter.check('1.1.1.1').allowed, true);
  const blocked = limiter.check('1.1.1.1');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(limiter.check('2.2.2.2').allowed, true);
});

test('LoginLockoutTracker locks after repeated failures and clears on success', () => {
  const tracker = new LoginLockoutTracker(3, 60_000);
  assert.equal(tracker.checkLocked('u1').locked, false);
  tracker.recordFailure('u1');
  tracker.recordFailure('u1');
  assert.equal(tracker.checkLocked('u1').locked, false);
  tracker.recordFailure('u1');
  assert.equal(tracker.checkLocked('u1').locked, true);
  tracker.clear('u1');
  assert.equal(tracker.checkLocked('u1').locked, false);
});
