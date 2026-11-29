import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT_FILES = [
  'index.html',
  'package.json',
  'bun.lock',
  'tsconfig.json',
  'vite.config.ts',
  'metadata.json',
  '.env.example',
  '.gitignore',
  'server.ts',
];

const ROOT_DIRS = ['src', 'server', 'public'];

function createTarHeader(filePath: string, size: number, mtimeSec: number): Buffer {
  const header = Buffer.alloc(512, 0);
  const normalized = filePath.replace(/\\/g, '/');

  let name = normalized;
  let prefix = '';
  if (Buffer.byteLength(normalized, 'utf8') > 100) {
    const idx = normalized.indexOf('/');
    if (idx > 0 && idx < 155 && Buffer.byteLength(normalized.slice(idx + 1), 'utf8') <= 100) {
      prefix = normalized.slice(0, idx);
      name = normalized.slice(idx + 1);
    } else {
      name = normalized.slice(-100);
    }
  }

  header.write(name, 0, 100, 'utf8');
  header.write('0000644\0', 100, 8, 'ascii');
  header.write('0000000\0', 108, 8, 'ascii');
  header.write('0000000\0', 116, 8, 'ascii');
  header.write(size.toString(8).padStart(11, '0') + '\0', 124, 12, 'ascii');
  header.write(Math.floor(mtimeSec).toString(8).padStart(11, '0') + '\0', 136, 12, 'ascii');
  header.fill(' ', 148, 156, 'ascii'); // checksum placeholder
  header.write('0', 156, 1, 'ascii');
  header.write('ustar\0', 257, 6, 'ascii');
  header.write('00', 263, 2, 'ascii');
  if (prefix) {
    header.write(prefix, 345, 155, 'utf8');
  }

  let checksum = 0;
  for (let i = 0; i < 512; i += 1) {
    checksum += header[i];
  }
  header.write(checksum.toString(8).padStart(6, '0') + '\0 ', 148, 8, 'ascii');
  return header;
}

export function isSafeExportRelativePath(relPath: string): boolean {
  const norm = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!norm || norm.includes('..')) return false;
  const base = path.posix.basename(norm);
  if (base.startsWith('.env') && base !== '.env.example') return false;
  if (norm.startsWith('data/') || norm === 'data') return false;
  if (norm.startsWith('node_modules/') || norm.startsWith('dist/') || norm.startsWith('.git/')) return false;
  if (norm.startsWith('.playwright-cli/') || norm.startsWith('.aistudio/')) return false;
  return true;
}

export function collectSafeFiles(rootDir: string): Array<{ relPath: string; absPath: string }> {
  const results: Array<{ relPath: string; absPath: string }> = [];
  const resolvedRoot = path.resolve(rootDir);

  for (const file of ROOT_FILES) {
    if (!isSafeExportRelativePath(file)) continue;
    const abs = path.resolve(resolvedRoot, file);
    if (abs.startsWith(resolvedRoot + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      results.push({ relPath: file, absPath: abs });
    }
  }

  const walk = (dirRel: string) => {
    const absDir = path.resolve(resolvedRoot, dirRel);
    if (!absDir.startsWith(resolvedRoot + path.sep) || !fs.existsSync(absDir)) return;
    const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const nextRel = `${dirRel}/${entry.name}`;
      if (!isSafeExportRelativePath(nextRel)) continue;
      const nextAbs = path.resolve(resolvedRoot, nextRel);
      if (!nextAbs.startsWith(resolvedRoot + path.sep)) continue;
      if (entry.isDirectory()) {
        walk(nextRel);
      } else if (entry.isFile()) {
        results.push({ relPath: nextRel, absPath: nextAbs });
      }
    }
  };

  for (const dir of ROOT_DIRS) {
    walk(dir);
  }

  return results;
}

export function createProjectTarGzBuffer(rootDir = process.cwd()): {
  buffer: Buffer;
  fileCount: number;
  files: string[];
} {
  const entries = collectSafeFiles(rootDir);
  const chunks: Buffer[] = [];

  for (const item of entries) {
    const data = fs.readFileSync(item.absPath);
    const stat = fs.statSync(item.absPath);
    const header = createTarHeader(`rose-studio/${item.relPath}`, data.length, stat.mtimeMs / 1000);
    chunks.push(header);
    if (data.length > 0) {
      chunks.push(data);
      const remainder = data.length % 512;
      if (remainder !== 0) {
        chunks.push(Buffer.alloc(512 - remainder, 0));
      }
    }
  }

  // Two 512-byte zero blocks mark end of tar archive
  chunks.push(Buffer.alloc(1024, 0));
  const tarBuffer = Buffer.concat(chunks);
  return {
    buffer: zlib.gzipSync(tarBuffer, { level: 6 }),
    fileCount: entries.length,
    files: entries.map((e) => e.relPath),
  };
}
