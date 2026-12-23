import dotenv from 'dotenv';
import path from 'path';

// Load .env file
dotenv.config();

function positiveSeconds(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface BotConfig {
  prefix: string;
  botPhoneNumber: string;
  maxImageSizeMB: number;
  maxVideoSizeMB: number;
  maxAudioSizeMB: number;
  maxStickerVideoDurationSec: number;
  stickerPackName: string;
  stickerAuthorName: string;
  authDir: string;
  tempDir: string;
  logLevel: string;
  settingsDatabasePath: string;
  botOwnerJids: string[];
  /**
   * Daftar JID chat yang diizinkan menggunakan bot.
   * Kosong = semua chat diizinkan. Isi dari env ALLOWED_CHATS (pisah koma).
   * Contoh: "6281234567890@s.whatsapp.net,120363000000000000@g.us"
   */
  allowedChats: string[];
  pairingTimeoutSec: number;
  triviaTimeoutSec: number;
  tebakVaultFile: string;
  readonly tebakVaultPassword: string;
  tebakImageUrlTemplate: string;
  tebakImageCacheMB: number;
  tebakAnswerWindowSec: number;
  readonly malClientId: string;
  readonly apitcgApiKey: string;
  readonly tmdbApiKey: string;
  supabaseUrl: string;
  readonly supabaseAnonKey: string;
  readonly supabaseServiceRoleKey: string;
  supabaseHokBucket: string;
  supabaseHokPrefix: string;
}

export const config: BotConfig = {
  prefix: process.env.BOT_PREFIX || '.',
  botPhoneNumber: (process.env.BOT_PHONE_NUMBER || '').replace(/[^0-9]/g, ''),
  maxImageSizeMB: Number(process.env.MAX_IMAGE_SIZE_MB) || 10,
  maxVideoSizeMB: Number(process.env.MAX_VIDEO_SIZE_MB) || 15,
  maxAudioSizeMB: Number(process.env.MAX_AUDIO_SIZE_MB) || 10,
  maxStickerVideoDurationSec: Number(process.env.MAX_STICKER_VIDEO_DURATION_SEC) || 10,
  stickerPackName: process.env.STICKER_PACK_NAME || 'Bot Stiker Termux',
  stickerAuthorName: process.env.STICKER_AUTHOR_NAME || 'Antigravity',
  authDir: path.resolve(process.cwd(), process.env.AUTH_DIR || 'auth'),
  tempDir: path.resolve(process.cwd(), process.env.TEMP_DIR || 'temp'),
  logLevel: process.env.LOG_LEVEL || 'info',
  settingsDatabasePath: path.resolve(
    process.cwd(),
    process.env.SETTINGS_DB_PATH || 'data/settings.db'
  ),
  botOwnerJids: (process.env.BOT_OWNER_JIDS || '')
    .split(',')
    .map((jid) => jid.trim())
    .filter(Boolean),
  allowedChats: (process.env.ALLOWED_CHATS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  pairingTimeoutSec: Number(process.env.PAIRING_TIMEOUT_SEC) || 180,
  triviaTimeoutSec: positiveSeconds(process.env.TRIVIA_TIMEOUT_SEC, 180),
  tebakVaultFile: path.resolve(process.cwd(), process.env.TEBAK_VAULT_FILE || 'data/pkg.dat'),
  tebakVaultPassword: '',
  tebakImageUrlTemplate: (process.env.TEBAK_IMAGE_URL_TEMPLATE || '').trim(),
  tebakImageCacheMB: Number(process.env.TEBAK_IMAGE_CACHE_MB) || 50,
  tebakAnswerWindowSec: positiveSeconds(process.env.TEBAK_ANSWER_WINDOW_SEC, 300),
  malClientId: '',
  apitcgApiKey: '',
  tmdbApiKey: '',
  supabaseUrl: (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
  supabaseAnonKey: '',
  supabaseServiceRoleKey: '',
  supabaseHokBucket: (process.env.SUPABASE_HOK_BUCKET || '').trim(),
  supabaseHokPrefix: (process.env.SUPABASE_HOK_PREFIX || 'heroes')
    .trim()
    .replace(/^\/+|\/+$/g, '') || 'heroes',
};

// Simpan password vault sebagai properti non-enumerable agar tidak pernah ikut tercetak saat config di-log/JSON.stringify
Object.defineProperty(config, 'tebakVaultPassword', {
  value: process.env.TEBAK_VAULT_PASSWORD || '',
  enumerable: false,
  writable: false,
  configurable: false,
});

Object.defineProperty(config, 'malClientId', {
  value: process.env.MAL_CLIENT_ID || '',
  enumerable: false,
  writable: false,
  configurable: false,
});

Object.defineProperty(config, 'apitcgApiKey', {
  value: process.env.APITCG_API_KEY || '',
  enumerable: false,
  writable: false,
  configurable: false,
});

Object.defineProperty(config, 'tmdbApiKey', {
  value: process.env.TMDB_API_KEY || '',
  enumerable: false,
  writable: false,
  configurable: false,
});

Object.defineProperty(config, 'supabaseAnonKey', {
  value: (process.env.SUPABASE_ANON_KEY || '').trim(),
  enumerable: false,
  writable: false,
  configurable: false,
});

Object.defineProperty(config, 'supabaseServiceRoleKey', {
  value: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  enumerable: false,
  writable: false,
  configurable: false,
});
