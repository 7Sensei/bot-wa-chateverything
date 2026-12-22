import type { ParsedCommand } from '../utils/message-extractor.js';
import type { WhatsAppOutboundContent } from '../views/whatsapp.view.js';
import {
  StickerPackNotFoundError,
  StickerPackService,
  type StickerPackManifest,
} from '../models/sticker-pack.service.js';

export interface PackCommandResult {
  handled: true;
  isMenu?: boolean;
  menuText?: string;
}

type SendText = (chatId: string, text: string, messageId?: string) => Promise<void>;
type SendMedia = (chatId: string, content: WhatsAppOutboundContent) => Promise<void>;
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
    private readonly wait: Wait = delay
  ) {}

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

    let itemNumber = 0;
    try {
      await this.sendText(
        context.chatId,
        `📦 Pack *${manifest.slug}* berisi ${manifest.count} item. Mulai dikirim satu per satu.`,
        context.messageId
      );
      for (const [index, item] of manifest.items.entries()) {
        itemNumber = index + 1;
        await this.sendMedia(context.chatId, assetContent(item.src));
        if (item.audio) {
          await this.wait(500);
          await this.sendMedia(context.chatId, {
            audio: { url: item.audio },
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true,
          });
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
}
