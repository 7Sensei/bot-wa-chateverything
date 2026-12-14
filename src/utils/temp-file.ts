import { randomUUID } from 'node:crypto';
import { mkdir, open, readdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/index.js';
import { logger } from './logger.js';

export async function ensureTempDir(tempDirectory = config.tempDir): Promise<void> {
  await mkdir(tempDirectory, { recursive: true });
}

export function createTempFilePath(
  extension: string,
  tempDirectory = config.tempDir
): string {
  const safeExtension = extension.replace(/^\./, '').replace(/[^a-zA-Z0-9]/g, '');
  if (!safeExtension) throw new Error('Ekstensi file sementara tidak valid.');
  return path.join(tempDirectory, `${randomUUID()}.${safeExtension}`);
}

export async function writeTempFile(
  buffer: Buffer,
  extension: string,
  tempDirectory = config.tempDir
): Promise<string> {
  await ensureTempDir(tempDirectory);
  const filePath = createTempFilePath(extension, tempDirectory);
  const file = await open(filePath, 'wx', 0o600);
  try {
    await file.writeFile(buffer);
    await file.close();
    return filePath;
  } catch (error) {
    try {
      await file.close();
    } catch (closeError) {
      logger.warn({ err: closeError, filePath }, 'Gagal menutup file sementara');
    }
    await deleteTempFile(filePath);
    throw error;
  }
}

export async function deleteTempFile(filePath: string | null | undefined): Promise<void> {
  if (!filePath) return;
  try {
    await unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      logger.warn({ filePath, err }, 'Gagal menghapus file sementara');
    }
  }
}

export async function cleanupTempDir(
  tempDirectory = config.tempDir,
  now = Date.now()
): Promise<void> {
  try {
    await ensureTempDir(tempDirectory);
    const files = await readdir(tempDirectory, { withFileTypes: true });
    for (const file of files) {
      if (!file.isFile()) continue;
      const fullPath = path.join(tempDirectory, file.name);
      try {
        const stats = await stat(fullPath);
        if (now - stats.mtimeMs > 15 * 60 * 1000) {
          await unlink(fullPath);
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          logger.warn({ err: error, filePath: fullPath }, 'Gagal membersihkan file sementara yatim');
        }
      }
    }
  } catch (err) {
    logger.warn({ err, tempDirectory }, 'Gagal membersihkan direktori temp');
  }
}
