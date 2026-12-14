import { watch, type FSWatcher } from 'node:fs';
import { mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { logger as defaultLogger } from '../utils/logger.js';
import type {
  CommandPlugin,
  PluginContext,
  PluginGuardRule,
  PluginMenuEntry,
  PluginResponse,
  PluginServices,
} from './plugin.types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPluginMenuEntry(value: unknown, commands: Set<string>): value is PluginMenuEntry {
  if (!isRecord(value)) return false;
  const command = typeof value.command === 'string' ? value.command.toLowerCase() : '';
  const aliases = value.aliases === undefined ||
    (Array.isArray(value.aliases) && value.aliases.every((alias) =>
      typeof alias === 'string' && commands.has(alias.toLowerCase())
    ));
  return /^[a-z0-9][a-z0-9_-]*$/i.test(command) &&
    commands.has(command) &&
    typeof value.category === 'string' && value.category.trim().length > 0 &&
    typeof value.description === 'string' && value.description.trim().length > 0 &&
    (value.icon === undefined ||
      (typeof value.icon === 'string' && value.icon.trim().length > 0)) &&
    (value.usage === undefined || typeof value.usage === 'string') &&
    aliases &&
    (value.groupOnly === undefined || typeof value.groupOnly === 'boolean');
}

function isPluginGuardRule(value: unknown): value is PluginGuardRule {
  if (!isRecord(value)) return false;
  return (value.groupOnly === undefined || typeof value.groupOnly === 'boolean') &&
    (value.adminOnly === undefined || typeof value.adminOnly === 'boolean') &&
    (value.ownerOnly === undefined || typeof value.ownerOnly === 'boolean') &&
    (value.botAdminRequired === undefined || typeof value.botAdminRequired === 'boolean') &&
    (value.cooldownMs === undefined ||
      (typeof value.cooldownMs === 'number' && Number.isFinite(value.cooldownMs) && value.cooldownMs >= 0));
}

function isCommandPlugin(value: unknown): value is CommandPlugin {
  if (!isRecord(value)) return false;
  const commands = Array.isArray(value.commands)
    ? new Set(value.commands.filter((command): command is string => typeof command === 'string')
      .map((command) => command.toLowerCase()))
    : new Set<string>();
  const validMenuEntries = value.menuEntries === undefined ||
    (Array.isArray(value.menuEntries) &&
      value.menuEntries.every((entry) => isPluginMenuEntry(entry, commands)));
  const validGroupCommands = value.requiresGroupMetadata === undefined ||
    (Array.isArray(value.requiresGroupMetadata) &&
      value.requiresGroupMetadata.every(
        (command) => typeof command === 'string' && Array.isArray(value.commands) &&
          value.commands.includes(command)
      ));
  const validGuards = value.guards === undefined || isPluginGuardRule(value.guards);
  const validCommandGuards = value.commandGuards === undefined ||
    (isRecord(value.commandGuards) &&
      Object.entries(value.commandGuards).every(([command, rule]) =>
        commands.has(command.toLowerCase()) && isPluginGuardRule(rule)
      ));
  return typeof value.name === 'string' &&
    value.name.length > 0 &&
    Array.isArray(value.commands) &&
    value.commands.length > 0 &&
    value.commands.every(
      (command) => typeof command === 'string' && /^[a-z0-9][a-z0-9_-]*$/i.test(command)
    ) &&
    validMenuEntries &&
    validGroupCommands &&
    validGuards &&
    validCommandGuards &&
    typeof value.handle === 'function';
}

export class PluginManager {
  private readonly pluginsByFile = new Map<string, CommandPlugin>();
  private readonly commandOwners = new Map<string, string>();
  private watcher: FSWatcher | null = null;
  private startPromise: Promise<void> | null = null;
  private reloadTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly cooldowns = new Map<string, number>();
  private readonly chatExecutions = new Map<string, number[]>();
  private nextCooldownCleanupAt = 0;
  private nextChatCleanupAt = 0;
  private moduleVersion = 0;
  private reloadTail: Promise<void> = Promise.resolve();

  constructor(
    private readonly directory = path.resolve(process.cwd(), 'src', 'plugins'),
    private readonly log = defaultLogger,
    private readonly nowFn: () => number = Date.now
  ) {}

  async start(): Promise<void> {
    if (!this.startPromise) {
      this.startPromise = this.initialize().catch((error: unknown) => {
        this.startPromise = null;
        throw error;
      });
    }
    await this.startPromise;
  }

  async stop(): Promise<void> {
    this.watcher?.close();
    this.watcher = null;
    if (this.reloadTimer) clearTimeout(this.reloadTimer);
    this.reloadTimer = null;
    this.startPromise = null;
    this.pluginsByFile.clear();
    this.commandOwners.clear();
    this.cooldowns.clear();
    this.chatExecutions.clear();
    this.nextCooldownCleanupAt = 0;
    this.nextChatCleanupAt = 0;
  }

  async dispatch(
    command: string,
    context: PluginContext,
    services: PluginServices
  ): Promise<PluginResponse | null> {
    await this.start();
    const owner = this.commandOwners.get(command.toLowerCase());
    if (!owner) return null;
    const plugin = this.pluginsByFile.get(owner);
    if (!plugin) return null;
    const normalizedCommand = command.toLowerCase();
    const guard = {
      ...plugin.guards,
      ...Object.entries(plugin.commandGuards ?? {}).find(
        ([guardCommand]) => guardCommand.toLowerCase() === normalizedCommand
      )?.[1],
    };
    const now = this.nowFn();
    const denial = this.checkGuards(plugin.name, normalizedCommand, context, guard, now);
    if (denial) return { isMenu: true, menuText: denial };
    const chatDenial = this.checkChatRateLimit(context.chatId, now);
    if (chatDenial) return { isMenu: true, menuText: chatDenial };
    this.applyCooldown(plugin.name, normalizedCommand, context, guard, now);
    return plugin.handle(context, services);
  }

  private checkGuards(
    pluginName: string,
    command: string,
    context: PluginContext,
    guard: PluginGuardRule,
    now: number
  ): string | null {
    if (guard.groupOnly && !context.isGroup) {
      return 'Perintah ini hanya dapat digunakan di dalam grup.';
    }
    if (guard.ownerOnly && !context.isOwner) {
      return 'Perintah ini hanya dapat digunakan oleh owner bot.';
    }
    if (guard.adminOnly && context.isGroup && !(context.isSenderAdmin ?? context.isGroupAdmin)) {
      return 'Perintah ini hanya dapat digunakan oleh admin grup.';
    }
    if (guard.botAdminRequired && context.isGroup && !context.isBotAdmin) {
      return 'Bot perlu dijadikan admin grup terlebih dahulu untuk menjalankan perintah ini.';
    }

    if (!(guard.cooldownMs && guard.cooldownMs > 0) || !context.senderJid) return null;
    if (now >= this.nextCooldownCleanupAt) {
      for (const [key, expiresAt] of this.cooldowns) {
        if (expiresAt <= now) this.cooldowns.delete(key);
      }
      this.nextCooldownCleanupAt = now + 60_000;
    }

    const key = `${pluginName}:${command}:${context.senderJid}`;
    const expiresAt = this.cooldowns.get(key);
    if (expiresAt !== undefined && expiresAt > now) {
      const waitSeconds = Math.ceil((expiresAt - now) / 1000);
      return `Tunggu ${waitSeconds} detik lagi sebelum memakai perintah ini.`;
    }
    return null;
  }

  private applyCooldown(
    pluginName: string,
    command: string,
    context: PluginContext,
    guard: PluginGuardRule,
    now: number
  ): void {
    if (!(guard.cooldownMs && guard.cooldownMs > 0) || !context.senderJid) return;
    this.cooldowns.set(
      `${pluginName}:${command}:${context.senderJid}`,
      now + guard.cooldownMs
    );
  }

  private checkChatRateLimit(chatId: string, now: number): string | null {
    if (!chatId) return null;
    const windowMs = 5_000;
    if (now >= this.nextChatCleanupAt) {
      for (const [jid, timestamps] of this.chatExecutions) {
        const recent = timestamps.filter((timestamp) => timestamp > now - windowMs);
        if (recent.length) this.chatExecutions.set(jid, recent);
        else this.chatExecutions.delete(jid);
      }
      this.nextChatCleanupAt = now + 60_000;
    }

    const recent = (this.chatExecutions.get(chatId) ?? [])
      .filter((timestamp) => timestamp > now - windowMs);
    if (recent.length >= 5) {
      this.chatExecutions.set(chatId, recent);
      return 'Terlalu banyak perintah di chat ini. Coba lagi dalam beberapa detik.';
    }
    recent.push(now);
    this.chatExecutions.set(chatId, recent);
    return null;
  }

  async getCommands(): Promise<string[]> {
    await this.start();
    return [...this.commandOwners.keys()].sort();
  }

  async getMenuEntries(): Promise<PluginMenuEntry[]> {
    await this.start();
    const entries: PluginMenuEntry[] = [];
    const registeredCommands = new Set(this.commandOwners.keys());
    const seenCommands = new Set<string>();
    for (const plugin of this.pluginsByFile.values()) {
      for (const entry of plugin.menuEntries ?? []) {
        const command = entry.command.toLowerCase();
        if (!registeredCommands.has(command) || seenCommands.has(command)) continue;
        seenCommands.add(command);
        const aliases = (entry.aliases ?? []).filter((alias) => {
          const normalized = alias.toLowerCase();
          if (!registeredCommands.has(normalized) || seenCommands.has(normalized)) return false;
          seenCommands.add(normalized);
          return true;
        });
        entries.push({
          ...entry,
          command,
          ...(aliases.length > 0 ? { aliases } : {}),
        });
      }
    }
    return entries;
  }

  requiresGroupMetadata(command: string): boolean {
    const owner = this.commandOwners.get(command.toLowerCase());
    const plugin = owner ? this.pluginsByFile.get(owner) : undefined;
    if (!plugin) return false;
    const normalizedCommand = command.toLowerCase();
    const legacyRequirement = plugin.requiresGroupMetadata?.some(
      (groupCommand) => groupCommand.toLowerCase() === normalizedCommand
    );
    const commandGuard = Object.entries(plugin.commandGuards ?? {}).find(
      ([guardCommand]) => guardCommand.toLowerCase() === normalizedCommand
    )?.[1];
    const guard = { ...plugin.guards, ...commandGuard };
    return legacyRequirement === true || guard.adminOnly === true || guard.botAdminRequired === true;
  }

  private async initialize(): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    this.watcher = watch(this.directory, (_eventType, fileName) => {
      if (!fileName) return;
      const changedName = fileName.toString();
      if (changedName.endsWith('.ts')) this.scheduleReload();
    });
    this.watcher.on('error', (error) => {
      this.log.error({ err: error, directory: this.directory }, 'Plugin watcher mengalami error');
    });

    await this.reloadPlugins();
    this.log.info({ count: this.pluginsByFile.size, directory: this.directory }, 'Plugin command dimuat');
  }

  private scheduleReload(): void {
    if (this.reloadTimer) clearTimeout(this.reloadTimer);
    this.reloadTimer = setTimeout(() => {
      this.reloadTimer = null;
      const reload = this.reloadTail.then(() => this.reloadPlugins());
      this.reloadTail = reload.catch((error: unknown) => {
        this.log.error({ err: error, directory: this.directory }, 'Gagal memuat ulang plugin');
      });
    }, 150);
    this.reloadTimer.unref();
  }

  private async reloadPlugins(): Promise<void> {
    const entries = await readdir(this.directory, { withFileTypes: true });
    const files = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.plugin.ts'))
      .map((entry) => entry.name)
      .sort();
    const present = new Set(files);

    for (const fileName of files) {
      await this.reloadPlugin(fileName);
    }
    for (const fileName of this.pluginsByFile.keys()) {
      if (!present.has(fileName)) this.unloadPlugin(fileName);
    }
  }

  private async reloadPlugin(fileName: string): Promise<void> {
    const filePath = path.join(this.directory, fileName);
    try {
      const fileStat = await stat(filePath);
      if (!fileStat.isFile()) {
        this.unloadPlugin(fileName);
        return;
      }

      this.moduleVersion++;
      const moduleUrl = `${pathToFileURL(filePath).href}?version=${this.moduleVersion}`;
      const module: unknown = await import(moduleUrl);
      const pluginExport = isRecord(module) ? module.default : undefined;
      if (!isCommandPlugin(pluginExport)) {
        throw new Error('Plugin harus mengekspor default object berisi name, commands, dan handle().');
      }

      const previous = this.pluginsByFile.get(fileName);
      const normalizedCommands = pluginExport.commands.map((command) => command.toLowerCase());
      if (new Set(normalizedCommands).size !== normalizedCommands.length) {
        throw new Error(`Plugin "${pluginExport.name}" memiliki command duplikat.`);
      }
      for (const command of normalizedCommands) {
        const owner = this.commandOwners.get(command);
        if (owner && owner !== fileName) {
          throw new Error(`Command "${command}" sudah didaftarkan plugin ${owner}.`);
        }
      }
      for (const [otherFile, otherPlugin] of this.pluginsByFile) {
        if (otherFile !== fileName && otherPlugin.name === pluginExport.name) {
          throw new Error(`Nama plugin "${pluginExport.name}" sudah digunakan oleh ${otherFile}.`);
        }
      }

      if (previous) this.unloadPlugin(fileName);
      this.pluginsByFile.set(fileName, pluginExport);
      for (const command of normalizedCommands) {
        this.commandOwners.set(command, fileName);
      }
      this.log.info({ plugin: pluginExport.name, commands: normalizedCommands }, 'Plugin dimuat');
    } catch (error) {
      this.log.error({ err: error, pluginFile: fileName }, 'Plugin tidak dapat dimuat');
    }
  }

  private unloadPlugin(fileName: string): void {
    const plugin = this.pluginsByFile.get(fileName);
    if (!plugin) return;
    for (const command of plugin.commands) {
      if (this.commandOwners.get(command.toLowerCase()) === fileName) {
        this.commandOwners.delete(command.toLowerCase());
      }
      for (const key of this.cooldowns.keys()) {
        if (key.startsWith(`${plugin.name}:`)) this.cooldowns.delete(key);
      }
    }
    this.pluginsByFile.delete(fileName);
    this.log.info({ plugin: plugin.name }, 'Plugin dilepas');
  }
}

export const commandPluginManager = new PluginManager();
