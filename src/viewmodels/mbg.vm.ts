import type { HokHeroService } from '../models/hok-hero.service.js';

export interface MbgCheckContext {
  targetName?: string;
  mentionedJids?: readonly string[];
  quotedSenderJid?: string;
  senderName?: string;
}

export interface MbgCheckResult {
  text: string;
  imageUrl: string;
  mentions?: string[];
}

const CAPTIONS = [
  (target: string, hero: string, skin: string, total: number) =>
    `MBG buat ${target} hari ini: *${hero}*\nSkin: ${skin} (1 dari ${total} koleksi)`,
  (target: string, hero: string, skin: string) =>
    `nih ${target}, kebagian *${hero}* (${skin}). lumayan banget kan`,
  (target: string, hero: string, skin: string) =>
    `${target} dapet jatah *${hero}*\nVersi: ${skin}`,
] as const;

function jidToNumber(jid: string): string {
  return jid.split('@')[0]?.replace(/:\d+$/, '') || jid;
}

function safeName(name: string | undefined): string {
  return name?.replace(/@/g, '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80) || '';
}

function randomIndex(length: number, random: () => number): number {
  const value = random();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak caption MBG tidak valid.');
  return Math.floor(Math.min(0.9999999999999999, Math.max(0, value)) * length);
}

export class MbgViewModel {
  constructor(
    private readonly hokHeroService: HokHeroService,
    private readonly random: () => number = Math.random
  ) {}

  async check(context: MbgCheckContext): Promise<MbgCheckResult> {
    const mentionedJid = context.mentionedJids?.[0];
    const explicitName = safeName(context.targetName);
    const quotedSenderJid = !mentionedJid && !explicitName
      ? context.quotedSenderJid
      : undefined;
    const targetJid = mentionedJid ?? quotedSenderJid;
    const target = targetJid
      ? `@${jidToNumber(targetJid)}`
      : explicitName || safeName(context.senderName) || 'kamu';
    const hero = await this.hokHeroService.getRandomHero();
    const caption = CAPTIONS[randomIndex(CAPTIONS.length, this.random)]!;

    return {
      text: caption(target, hero.heroName, hero.skinLabel, hero.totalSkins),
      imageUrl: hero.imageUrl,
      ...(targetJid ? { mentions: [targetJid] } : {}),
    };
  }
}
