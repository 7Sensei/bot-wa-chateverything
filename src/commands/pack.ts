import type { ParsedCommand } from '../utils/message-extractor.js';
import type { WhatsAppOutboundContent } from '../views/whatsapp.view.js';
import {
  StickerPackNotFoundError,
  StickerPackService,
  type StickerPackManifest,
} from '../models/sticker-pack.service.js';
import type { SoundStickerInput } from '../models/sound-sticker.service.js';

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
    private readonly timeoutMs = 15_000
  ) {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError('Batas waktu unduhan sticker pack harus positif.');
    }
  }

  async handle(context: ParsedCommand): Promise<PackCommandResult> {
    if (context.args.length > 1) {
      return {
        handled: true,
        isMenu: true,
        menuText: 'Gunakan *.pack* untuk melihat daftar, atau *.pack <slug>* untuk mengambil satu pack.',
      };
    }

    const slug = context.args[0];
    if (!slug) {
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
