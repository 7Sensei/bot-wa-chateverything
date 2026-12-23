import type { ParsedCommand, ParsedMedia } from '../utils/message-extractor.js';
import type { WhatsAppOutboundContent } from '../views/whatsapp.view.js';
import {
  StickerPackNotFoundError,
  StickerPackService,
  type StickerPackManifest,
} from '../models/sticker-pack.service.js';
import {
  assertSoundStickerLimits,
  SOUND_STICKER_MAX_WEBP_BYTES,
  type SoundStickerInput,
} from '../models/sound-sticker.service.js';
import type { SoundStickerResult } from '../models/types.js';

export interface PackCommandResult {
  handled: true;
  isMenu?: boolean;
  menuText?: string;
}

type SendText = (chatId: string, text: string, messageId?: string) => Promise<void>;
type SendMedia = (chatId: string, content: WhatsAppOutboundContent) => Promise<void>;
type SendSoundSticker = (
  chatId: string,
  input: Omit<SoundStickerInput, 'quoted'>
) => Promise<void>;
type BuildSoundSticker = (input: Buffer) => Promise<SoundStickerResult>;
type Wait = (milliseconds: number) => Promise<void>;

const delay: Wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

function assetContent(url: string): WhatsAppOutboundContent {
  const pathname = new URL(url).pathname.toLowerCase();
  if (pathname.endsWith('.webp')) return { sticker: { url } };
  if (pathname.endsWith('.mp4') || pathname.endsWith('.webm')) {
    return { video: { url }, gifPlayback: true };
  }
  return { image: { url } };
}

function isWebpUrl(url: string): boolean {
  return new URL(url).pathname.toLowerCase().endsWith('.webp');
}

function isWebpBuffer(buffer: Buffer): boolean {
  return buffer.length >= 20 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';
}

function isAuthorizedPackManager(context: ParsedCommand): boolean {
  return context.isOwner === true ||
    (context.isGroup === true && (context.isSenderAdmin ?? context.isGroupAdmin) === true);
}

function formatPackList(packs: Awaited<ReturnType<StickerPackService['getStickerPacks']>>): string {
  if (packs.length === 0) return 'Belum ada sticker pack yang tersedia.';
  const entries = packs.map((pack, index) =>
    `${index + 1}. *${pack.title}* — ${pack.count} item — ${pack.hasAudio ? '🔊 Ada audio' : '🔇 Tanpa audio'}\n` +
    `   Contoh: *.pack ${pack.slug}*`
  );
  return `📦 *Daftar Sound Sticker Pack*\n\n${entries.join('\n\n')}`;
}

function failureMessage(error: unknown, slug: string): string {
  if (error instanceof StickerPackNotFoundError) {
    return `❌ Pack "${slug}" tidak ditemukan. Cek nama slug dengan perintah *.pack*.`;
  }
  if (error instanceof Error && error.message) {
    return `❌ ${error.message}`;
  }
  return `❌ Gagal mengambil pack "${slug}". Coba lagi beberapa saat ya.`;
}

export class PackCommand {
  constructor(
    private readonly service: StickerPackService,
    private readonly sendText: SendText,
    private readonly sendMedia: SendMedia,
    private readonly sendSoundSticker: SendSoundSticker,
    private readonly wait: Wait = delay,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 15_000,
    private readonly buildSoundSticker?: BuildSoundSticker
  ) {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError('Batas waktu unduhan sticker pack harus positif.');
    }
  }

  async handle(context: ParsedCommand): Promise<PackCommandResult> {
    const subcommand = context.args[0]?.toLowerCase();
    if (subcommand === 'upload') {
      const slug = context.args[1];
      if (context.args.length !== 2 || !slug) {
        return {
          handled: true,
          isMenu: true,
          menuText: 'Gunakan *.pack upload <slug>* sambil melampirkan atau me-reply stiker WebP atau video/GIF.',
        };
      }
      if (!isAuthorizedPackManager(context)) {
        return {
          handled: true,
          isMenu: true,
          menuText: '❌ Upload pack hanya dapat digunakan oleh owner bot atau admin grup.',
        };
      }
      return this.uploadItem(context, slug.trim().toLowerCase());
    }

    if (subcommand === 'refresh') {
      if (context.args.length !== 1) {
        return { handled: true, isMenu: true, menuText: 'Gunakan *.pack refresh*.' };
      }
      if (!isAuthorizedPackManager(context)) {
        return {
          handled: true,
          isMenu: true,
          menuText: '❌ Refresh daftar pack hanya dapat digunakan oleh owner bot atau admin grup.',
        };
      }
      try {
        const packs = await this.service.refreshStickerPacksFromSupabase();
        return {
          handled: true,
          isMenu: true,
          menuText: `✅ Daftar pack berhasil diperbarui dari Supabase.\n\n${formatPackList(packs)}`,
        };
      } catch (error) {
        return { handled: true, isMenu: true, menuText: failureMessage(error, '') };
      }
    }

    if (subcommand === 'list') {
      if (context.args.length !== 1) {
        return {
          handled: true,
          isMenu: true,
          menuText: 'Gunakan *.pack list* atau *.pack <slug>*.',
        };
      }
      return this.listPacks();
    }

    if (context.args.length > 1) {
      return {
        handled: true,
        isMenu: true,
        menuText: 'Gunakan *.pack* untuk melihat daftar, atau *.pack <slug>* untuk mengambil satu pack.',
      };
    }

    const slug = context.args[0];
    if (!slug) {
      return this.listPacks();
    }

    let manifest: StickerPackManifest;
    try {
      manifest = await this.service.getStickerPackManifest(slug);
    } catch (error) {
      return { handled: true, isMenu: true, menuText: failureMessage(error, slug) };
    }

    const invalidSoundItem = manifest.items.find(
      (item) => item.audio && (item.durationMs === undefined || !isWebpUrl(item.src))
    );
    if (invalidSoundItem) {
      return {
        handled: true,
        isMenu: true,
        menuText: `❌ Data sound sticker pada pack "${slug}" tidak lengkap. Item dengan audio harus memiliki file WebP dan durationMs.`,
      };
    }

    let itemNumber = 0;
    try {
      await this.sendText(
        context.chatId,
        `📦 Pack *${manifest.slug}* berisi ${manifest.count} item. Mulai dikirim satu per satu.`,
        context.messageId
      );
      for (const [index, item] of manifest.items.entries()) {
        itemNumber = index + 1;
        if (item.audio && item.durationMs !== undefined) {
          const [sticker, audio] = await Promise.all([
            this.downloadAsset(item.src),
            this.downloadAsset(item.audio),
          ]);
          await this.sendSoundSticker(context.chatId, {
            sticker,
            audio,
            durationMs: item.durationMs,
          });
        } else {
          await this.sendMedia(context.chatId, assetContent(item.src));
        }
        if (index < manifest.items.length - 1) await this.wait(1200);
      }
      return { handled: true };
    } catch (error) {
      return {
        handled: true,
        isMenu: true,
        menuText: `❌ Pengiriman pack "${slug}" terhenti${itemNumber ? ` pada item ${itemNumber}` : ''} dari ${manifest.count}. ${error instanceof Error ? error.message : 'Coba lagi nanti.'}`,
      };
    }
  }

  private async listPacks(): Promise<PackCommandResult> {
    try {
      return {
        handled: true,
        isMenu: true,
        menuText: formatPackList(await this.service.getStickerPacks()),
      };
    } catch (error) {
      return {
        handled: true,
        isMenu: true,
        menuText: failureMessage(error, ''),
      };
    }
  }

  private async uploadItem(
    context: ParsedCommand,
    slug: string
  ): Promise<PackCommandResult> {
    try {
      if (!/^[a-z0-9][a-z0-9_-]*$/i.test(slug)) {
        throw new Error('Slug pack tidak valid. Gunakan huruf, angka, tanda hubung, atau garis bawah.');
      }
      if (!context.media) {
        throw new Error('Lampirkan atau reply stiker WebP atau video/GIF dengan *.pack upload <slug>*.');
      }

      const asset = await this.prepareUploadAsset(context.media);
      const existing = await this.getExistingManifest(slug);
      const nextNumber = existing.items.reduce((highest, item) => {
        const itemNumber = /^\d+$/.test(item.id) ? Number(item.id) : 0;
        return Math.max(highest, itemNumber);
      }, 0) + 1;
      const id = String(nextNumber).padStart(2, '0');
      const stickerFileName = `${id}.webp`;
      const stickerUrl = await this.service.uploadPackAsset(
        slug,
        stickerFileName,
        asset.sticker,
        'image/webp'
      );

      const newItem: StickerPackManifest['items'][number] = {
        id,
        src: stickerUrl,
      };
      if (asset.audio) {
        const audioFileName = `${id}.ogg`;
        const audioUrl = await this.service.uploadPackAsset(
          slug,
          audioFileName,
          asset.audio,
          'audio/ogg'
        );
        newItem.audio = audioUrl;
        newItem.durationMs = asset.durationMs;
      }

      const items = [...existing.items, newItem];
      const manifest: StickerPackManifest = {
        slug,
        count: items.length,
        hasAudio: items.some((item) => Boolean(item.audio)),
        items,
      };
      await this.service.uploadPackAsset(
        slug,
        'manifest.json',
        Buffer.from(JSON.stringify(manifest, null, 2)),
        'application/json'
      );
      await this.service.rebuildAndUploadPacksJson();

      return {
        handled: true,
        isMenu: true,
        menuText:
          `✅ Berhasil menambahkan item *${id}* ke pack *${slug}*.\n` +
          `Jumlah item sekarang: *${items.length}*.\n` +
          `WebP: ${stickerUrl}` +
          (newItem.audio ? `\nAudio: ${newItem.audio}` : ''),
      };
    } catch (error) {
      return {
        handled: true,
        isMenu: true,
        menuText: `❌ Gagal mengunggah item ke pack "${slug}". ${error instanceof Error ? error.message : 'Coba lagi nanti.'}`,
      };
    }
  }

  private async getExistingManifest(slug: string): Promise<StickerPackManifest> {
    try {
      return await this.service.getStickerPackManifest(slug);
    } catch (error) {
      if (!(error instanceof StickerPackNotFoundError)) throw error;
      return { slug, count: 0, hasAudio: false, items: [] };
    }
  }

  private async prepareUploadAsset(
    media: ParsedMedia
  ): Promise<{ sticker: Buffer; audio?: Buffer; durationMs?: number }> {
    const mimeType = media.mimetype.toLowerCase();
    if (mimeType === 'image/webp' || media.fileName?.toLowerCase().endsWith('.webp')) {
      if (media.fileLength && media.fileLength > SOUND_STICKER_MAX_WEBP_BYTES) {
        throw new Error(`WebP melebihi batas ${SOUND_STICKER_MAX_WEBP_BYTES} byte.`);
      }
      const sticker = await media.download();
      this.assertValidWebp(sticker);
      return { sticker };
    }

    if (!mimeType.startsWith('video/') && !media.isAnimated) {
      throw new Error('Format tidak didukung. Gunakan stiker WebP atau video/GIF bersuara.');
    }
    if (!this.buildSoundSticker) {
      throw new Error('Pemroses sound sticker belum tersedia.');
    }

    const source = await media.download();
    const result = await this.buildSoundSticker(source);
    this.assertValidWebp(result.sticker);
    if (!result.hasAudio) return { sticker: result.sticker };
    if (!result.audio) {
      throw new Error('Audio sound sticker tidak berhasil dibuat.');
    }

    const soundSticker = {
      sticker: result.sticker,
      audio: result.audio,
      durationMs: result.durationMs,
    };
    assertSoundStickerLimits(soundSticker);
    return {
      sticker: result.sticker,
      audio: result.audio,
      durationMs: result.durationMs,
    };
  }

  private assertValidWebp(sticker: Buffer): void {
    if (!isWebpBuffer(sticker)) throw new Error('Media yang diterima bukan file WebP yang valid.');
    if (sticker.length > SOUND_STICKER_MAX_WEBP_BYTES) {
      throw new Error(`WebP melebihi batas ${SOUND_STICKER_MAX_WEBP_BYTES} byte.`);
    }
  }

  private async downloadAsset(url: string): Promise<Buffer> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Gagal mengunduh media sound sticker (HTTP ${response.status}).`);
      }
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Gagal mengunduh media')) {
        throw error;
      }
      if (controller.signal.aborted) {
        throw new Error('Unduhan media sound sticker melewati batas waktu.');
      }
      throw new Error('Gagal mengunduh file WebP atau Ogg untuk sound sticker.');
    } finally {
      clearTimeout(timer);
    }
  }
}
