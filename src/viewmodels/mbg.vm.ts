import type { HokHeroService } from '../models/hok-hero.service.js';
import type { HokHeroMetadata } from '../models/hok-hero-metadata.js';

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

function jidToNumber(jid: string): string {
  return jid.split('@')[0]?.replace(/:\d+$/, '') || jid;
}

function safeName(name: string | undefined): string {
  return name?.replace(/@/g, '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80) || '';
}

function nonEmpty(value: string | undefined): string | undefined {
  const cleaned = value?.trim();
  if (!cleaned || /^(?:none|null|undefined|-)$/i.test(cleaned)) return undefined;
  return cleaned;
}

function randomCompatibility(random: () => number): number {
  const value = random();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak kecocokan MBG tidak valid.');
  const unit = Math.min(0.9999999999999999, Math.max(0, value));
  return 1 + Math.floor(unit * 100);
}

function metadataLines(metadata: HokHeroMetadata | undefined): string[] {
  if (!metadata) return [];

  const lines: string[] = [];
  const role = nonEmpty(metadata.role);
  const lanes = metadata.lanes
    ?.map(nonEmpty)
    .filter((lane): lane is string => lane !== undefined);
  if (role) {
    lines.push(`⚔️ Role: *${role}*${lanes?.length ? ` (${lanes.join(' / ')})` : ''}`);
  }

  const specialties = [nonEmpty(metadata.focus), nonEmpty(metadata.specialty)]
    .filter((value): value is string => value !== undefined);
  if (specialties.length > 0) {
    lines.push(`🎯 Spesialisasi: *${specialties.join(' · ')}*`);
  }

  const region = nonEmpty(metadata.region);
  const location = nonEmpty(metadata.location);
  const faction = nonEmpty(metadata.faction);
  const territory = region
    ? `${region}${location ? ` (${location})` : ''}${faction ? ` · ${faction}` : ''}`
    : [location, faction].filter((value): value is string => value !== undefined).join(' · ');
  if (territory) lines.push(`🗺️ Wilayah: *${territory}*`);

  const identity = nonEmpty(metadata.identity);
  if (identity) lines.push(`🎭 Identitas: *${identity}*`);

  const profile = [nonEmpty(metadata.species), nonEmpty(metadata.height)]
    .filter((value): value is string => value !== undefined);
  if (profile.length > 0) lines.push(`📏 Profil: *${profile.join(' · ')}*`);
  return lines;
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
    const hero = await this.hokHeroService.pickRandomHero();
    const cnName = nonEmpty(hero.metadata?.cnName);
    const compatibility = randomCompatibility(this.random);

    return {
      text: [
        `💖 Cek MBG: ${target}`,
        '',
        `🌸 Hero: *${hero.heroName}*${cnName ? ` (${cnName})` : ''}`,
        ...metadataLines(hero.metadata),
        `💞 Kecocokan: *${compatibility}%*`,
      ].join('\n'),
      imageUrl: hero.imageUrl,
      ...(targetJid ? { mentions: [targetJid] } : {}),
    };
  }
}
