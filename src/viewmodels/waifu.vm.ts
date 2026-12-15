import type { WaifuService } from '../models/waifu.service.js';

export interface WaifuCheckContext {
  targetName?: string;
  mentionedJids?: readonly string[];
  quotedSenderJid?: string;
  senderName?: string;
}

export interface WaifuCheckResult {
  text: string;
  imageUrl: string;
  mentions?: string[];
}

const PERSONALITIES = [
  'Tsundere',
  'Deredere',
  'Kuudere',
  'Genki',
  'Onee-san',
  'Yandere',
] as const;

function randomInteger(maxInclusive: number, randomFn: () => number): number {
  const value = randomFn();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak tidak valid.');
  const unit = Math.min(0.9999999999999999, Math.max(0, value));
  return Math.floor(unit * (maxInclusive + 1));
}

function safeName(name: string | undefined): string {
  return name?.replace(/@/g, '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80) || '';
}

function jidToNumber(jid: string): string {
  return jid.split('@')[0]?.replace(/:\d+$/, '') || jid;
}

export class WaifuViewModel {
  constructor(
    private readonly waifuService: WaifuService,
    private readonly randomFn: () => number = Math.random
  ) {}

  async check(context: WaifuCheckContext): Promise<WaifuCheckResult> {
    const mentionedJid = context.mentionedJids?.[0];
    const explicitName = safeName(context.targetName);
    const quotedSenderJid = !mentionedJid && !explicitName
      ? context.quotedSenderJid
      : undefined;
    const targetJid = mentionedJid ?? quotedSenderJid;
    const targetName = targetJid
      ? `@${jidToNumber(targetJid)}`
      : explicitName || safeName(context.senderName) || 'Kamu';
    const waifu = await this.waifuService.getRandomWaifu();
    const compatibility = randomInteger(100, this.randomFn);
    const personality = PERSONALITIES[randomInteger(PERSONALITIES.length - 1, this.randomFn)]!;
    const name = waifu.nativeName
      ? `${waifu.name} (${waifu.nativeName})`
      : waifu.name;

    return {
      text: [
        `💖 *Cek Waifu: ${targetName}*`,
        '',
        `🌸 Waifu: *${name}*`,
        ...(waifu.animeTitle ? [`📺 Anime: *${waifu.animeTitle}*`] : []),
        `💞 Kecocokan: *${compatibility}%*`,
        `🎭 Tipe kepribadian: *${personality}*`,
        ...(waifu.favorites === null
          ? []
          : [`⭐ Favorit AniList: *${waifu.favorites.toLocaleString('id-ID')}*`]),
        `🔗 ${waifu.sourceUrl}`,
      ].join('\n'),
      imageUrl: waifu.imageUrl,
      ...(targetJid ? { mentions: [targetJid] } : {}),
    };
  }
}
