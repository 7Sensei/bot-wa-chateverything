import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

let temporaryFileSequence = 0;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function errorCode(error: unknown): string | undefined {
  return isRecord(error) && typeof error.code === 'string' ? error.code : undefined;
}

export class JsonFileStore<T> {
  constructor(
    private readonly filePath: string,
    private readonly defaultFactory: () => T
  ) {}

  read(): T {
    let content: string;
    try {
      content = readFileSync(this.filePath, 'utf8');
    } catch (error) {
      if (errorCode(error) === 'ENOENT') return this.defaultFactory();
      throw error;
    }

    try {
      return JSON.parse(content) as T;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      this.backupCorruptFile(error);
      return this.defaultFactory();
    }
  }

  write(data: T): void {
    const serialized = JSON.stringify(data, null, 2);
    if (serialized === undefined) {
      throw new TypeError('Data tidak dapat diserialisasi sebagai JSON.');
    }

    mkdirSync(path.dirname(this.filePath), { recursive: true });
    const sequence = temporaryFileSequence++;
    const temporaryPath =
      `${this.filePath}.${process.pid}.${Date.now()}.${sequence}.tmp`;
    try {
      writeFileSync(temporaryPath, `${serialized}\n`, { encoding: 'utf8', flag: 'wx' });
      renameSync(temporaryPath, this.filePath);
    } catch (error) {
      try {
        unlinkSync(temporaryPath);
      } catch (cleanupError) {
        if (errorCode(cleanupError) !== 'ENOENT') {
          throw new AggregateError(
            [error, cleanupError],
            `Gagal menulis file JSON dan membersihkan file sementara: ${this.filePath}`
          );
        }
      }
      throw error;
    }
  }

  update(mutator: (current: T) => T): T {
    const next = mutator(this.read());
    this.write(next);
    return next;
  }

  private backupCorruptFile(cause: SyntaxError): void {
    const baseBackupPath = `${this.filePath}.corrupt-${Date.now()}`;
    let backupPath = baseBackupPath;
    let suffix = 1;
    while (existsSync(backupPath)) {
      backupPath = `${baseBackupPath}-${suffix++}`;
    }

    try {
      renameSync(this.filePath, backupPath);
    } catch (error) {
      throw new Error(`Gagal mencadangkan file JSON yang rusak: ${this.filePath}`, {
        cause: error || cause,
      });
    }
  }
}
