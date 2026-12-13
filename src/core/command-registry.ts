/**
 * Registry command ringan untuk memisahkan parsing perintah dari eksekusinya.
 *
 * Registry ini sengaja tidak mengetahui WhatsApp atau ViewModel tertentu.
 * Feature dapat mendaftarkan beberapa alias ke satu handler, sementara router
 * hanya bertugas mencari dan menjalankan handler yang sesuai.
 */
export type CommandHandler<TContext, TResult> = (
  context: TContext,
  command: string
) => Promise<TResult> | TResult;

export class CommandRegistry<TContext, TResult> {
  private readonly handlers = new Map<string, CommandHandler<TContext, TResult>>();

  register(
    commands: readonly string[],
    handler: CommandHandler<TContext, TResult>
  ): this {
    const normalizedCommands = commands.map((command) => command.trim().toLowerCase());
    if (new Set(normalizedCommands).size !== normalizedCommands.length) {
      throw new Error('Daftar command berisi alias duplikat.');
    }
    for (const [index, normalized] of normalizedCommands.entries()) {
      const command = commands[index]!;
      if (!normalized) throw new Error('Command tidak boleh kosong.');
      if (!/^[a-z0-9][a-z0-9_-]*$/i.test(normalized)) {
        throw new Error(`Format command tidak valid: ${command}`);
      }
      if (this.handlers.has(normalized)) {
        throw new Error(`Command sudah terdaftar: ${normalized}`);
      }
    }
    for (const normalized of normalizedCommands) this.handlers.set(normalized, handler);
    return this;
  }

  get(command: string | undefined): CommandHandler<TContext, TResult> | undefined {
    if (!command) return undefined;
    return this.handlers.get(command.toLowerCase());
  }

  has(command: string | undefined): boolean {
    return this.get(command) !== undefined;
  }

  commands(): string[] {
    return [...this.handlers.keys()].sort();
  }
}
