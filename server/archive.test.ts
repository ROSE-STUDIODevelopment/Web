import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { createProjectTarGzBuffer, isSafeExportRelativePath } from './archive';

test('isSafeExportRelativePath blocks secret .env files, runtime data, and build directories', () => {
  assert.equal(isSafeExportRelativePath('.env'), false);
  assert.equal(isSafeExportRelativePath('.env.local'), false);
  assert.equal(isSafeExportRelativePath('.env.example'), true);
  assert.equal(isSafeExportRelativePath('data/rose_studios.sqlite'), false);
  assert.equal(isSafeExportRelativePath('node_modules/react/index.js'), false);
  assert.equal(isSafeExportRelativePath('../secret.txt'), false);
  assert.equal(isSafeExportRelativePath('src/App.tsx'), true);
  assert.equal(isSafeExportRelativePath('server.ts'), true);
});

test('createProjectTarGzBuffer produces a valid gzip archive containing core source files', () => {
  const { buffer, fileCount, files } = createProjectTarGzBuffer();
  assert.ok(fileCount >= 10);
  assert.ok(files.includes('package.json'));
  assert.ok(files.includes('server.ts'));
  assert.ok(!files.some((f) => f.startsWith('data/') || f === '.env'));
  const tar = zlib.gunzipSync(buffer).toString('utf8');
  assert.ok(tar.includes('rose-studio/package.json'));
});
