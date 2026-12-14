import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path, { dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, '..');
const sourceDirectory = path.join(projectRoot, 'src');
const testFiles = readdirSync(sourceDirectory, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.test.ts'))
  .map((entry) => path.resolve(entry.parentPath, entry.name))
  .sort();

if (testFiles.length === 0) {
  console.error(`Tidak ditemukan file *.test.ts di ${sourceDirectory}.`);
  process.exitCode = 1;
} else {
  const require = createRequire(import.meta.url);
  const tsxPackage = require.resolve('tsx/package.json');
  const tsxCli = path.join(dirname(tsxPackage), 'dist', 'cli.mjs');
  const result = spawnSync(
    process.execPath,
    [tsxCli, '--test', '--test-concurrency=1', ...process.argv.slice(2), ...testFiles],
    { cwd: projectRoot, stdio: 'inherit' }
  );
  if (result.error) {
    console.error('Gagal menjalankan test runner:', result.error);
    process.exitCode = 1;
  } else {
    process.exitCode = result.status ?? 1;
  }
}
