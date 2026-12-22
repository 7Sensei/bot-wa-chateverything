import assert from 'node:assert/strict';
import test from 'node:test';
import { PackCommand } from './pack.js';
import { StickerPackService } from '../models/sticker-pack.service.js';

function context(args: string[] = []) {
  return {
    chatId: 'group@g.us',
    senderId: 'user@s.whatsapp.net',
    messageId: 'message-id',
    command: 'pack',
    args,
    rawText: `.pack ${args.join(' ')}`.trim(),
  };
}

function serviceWith(payload: unknown, status = 200): StickerPackService {
  return new StickerPackService({
    fetchImpl: async () => Response.json(payload, { status }),
  });
}

test('pack without slug lists all packs and usage examples', async () => {
  const command = new PackCommand(serviceWith([{
    slug: 'lofi',
    title: 'Lo-fi Sounds',
    category: 'music',
    count: 4,
    hasAudio: true,
    manifestUrl: 'https://assets.example/pack/lofi/manifest.json',
    stickers: [],
  }]), async () => undefined, async () => undefined);

  const result = await command.handle(context());
  assert.match(result.menuText || '', /Lo-fi Sounds/);
  assert.match(result.menuText || '', /4 item/);
  assert.match(result.menuText || '', /Ada audio/);
  assert.match(result.menuText || '', /\.pack lofi/);
});

test('pack sends sticker, video, image and voice-note assets sequentially', async () => {
  const sentText: string[] = [];
  const sentMedia: unknown[] = [];
  const waits: number[] = [];
  const command = new PackCommand(
    serviceWith({
      slug: 'lofi',
      count: 3,
      hasAudio: true,
      items: [
        { id: 'sticker', src: 'https://assets.example/one.webp', audio: 'https://assets.example/one.ogg' },
        { id: 'video', src: 'https://assets.example/two.mp4' },
        { id: 'image', src: 'https://assets.example/three.png' },
      ],
    }),
    async (_chatId, text, messageId) => {
      sentText.push(`${text}:${messageId}`);
    },
    async (_chatId, content) => {
      sentMedia.push(content);
    },
    async (milliseconds) => {
      waits.push(milliseconds);
    }
  );

  const result = await command.handle(context(['lofi']));
  assert.deepEqual(result, { handled: true });
  assert.match(sentText[0] || '', /3 item/);
  assert.equal(sentText[0]?.endsWith(':message-id'), true);
  assert.deepEqual(sentMedia, [
    { sticker: { url: 'https://assets.example/one.webp' } },
    {
      audio: { url: 'https://assets.example/one.ogg' },
      mimetype: 'audio/ogg; codecs=opus',
      ptt: true,
    },
    { video: { url: 'https://assets.example/two.mp4' }, gifPlayback: true },
    { image: { url: 'https://assets.example/three.png' } },
  ]);
  assert.deepEqual(waits, [500, 1200, 1200]);
});

test('pack reports a missing slug clearly', async () => {
  const command = new PackCommand(
    serviceWith(null, 404),
    async () => undefined,
    async () => undefined
  );
  const result = await command.handle(context(['missing']));
  assert.match(result.menuText || '', /Pack "missing" tidak ditemukan/);
});
