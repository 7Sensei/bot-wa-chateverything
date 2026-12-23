import assert from 'node:assert/strict';
import test from 'node:test';
import { PackCommand } from './pack.js';
import { StickerPackService } from '../models/sticker-pack.service.js';
import type { ParsedCommand } from '../utils/message-extractor.js';
import type { SoundStickerResult } from '../models/types.js';

function context(
  args: string[] = [],
  overrides: Partial<ParsedCommand> = {}
): ParsedCommand {
  return {
    chatId: 'group@g.us',
    senderId: 'user@s.whatsapp.net',
    messageId: 'message-id',
    command: 'pack',
    args,
    rawText: `.pack ${args.join(' ')}`.trim(),
    ...overrides,
  };
}

function validWebp(): Buffer {
  const buffer = Buffer.alloc(20);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(12, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.write('VP8 ', 12, 'ascii');
  return buffer;
}

function serviceWith(payload: unknown, status = 200): StickerPackService {
  return new StickerPackService({
    fetchImpl: async () => Response.json(payload, { status }),
  });
}

function uploadService() {
  const uploaded = new Map<string, Buffer>();
  let manifest: unknown;
  let packsJson: unknown;
  const service = new StickerPackService({
    supabaseUrl: 'https://supabase.example',
    serviceRoleKey: 'service-role-secret',
    fetchImpl: async (input, init = {}) => {
      const url = String(input);
      if (init.method === 'POST' && url.endsWith('/object/list/assets-stickers')) {
        return Response.json([{ id: null, name: 'lofi' }]);
      }
      if (init.method === 'POST' && url.endsWith('/pack/lofi/manifest.json')) {
        const body = Buffer.from(await new Response(init.body).arrayBuffer());
        uploaded.set('manifest.json', body);
        manifest = JSON.parse(body.toString());
        return new Response(null, { status: 200 });
      }
      if (init.method === 'POST' && url.endsWith('/assets-stickers/packs.json')) {
        packsJson = JSON.parse(String(init.body));
        return new Response(null, { status: 200 });
      }
      if (init.method === 'POST' && url.includes('/object/assets-stickers/pack/lofi/')) {
        const fileName = url.split('/').pop() || '';
        uploaded.set(fileName, Buffer.from(await new Response(init.body).arrayBuffer()));
        return new Response(null, { status: 200 });
      }
      if (url.endsWith('/pack/lofi/manifest.json') && manifest) {
        return Response.json(manifest);
      }
      if (url.endsWith('/pack/lofi/manifest.json')) {
        return new Response(null, { status: 404 });
      }
      throw new Error(`Unexpected request ${init.method || 'GET'} ${url}`);
    },
  });
  return {
    service,
    uploaded,
    getPacksJson: () => packsJson,
  };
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
  }]), async () => undefined, async () => undefined, async () => undefined);

  const result = await command.handle(context());
  assert.match(result.menuText || '', /Lo-fi Sounds/);
  assert.match(result.menuText || '', /4 item/);
  assert.match(result.menuText || '', /Ada audio/);
  assert.match(result.menuText || '', /\.pack lofi/);
});

test('pack sends sound sticker pairs as one message and other media normally', async () => {
  const sentText: string[] = [];
  const sentMedia: unknown[] = [];
  const sentSoundStickers: unknown[] = [];
  const waits: number[] = [];
  const command = new PackCommand(
    serviceWith({
      slug: 'lofi',
      count: 3,
      hasAudio: true,
      items: [
        {
          id: 'sticker',
          src: 'https://assets.example/one.webp',
          audio: 'https://assets.example/one.ogg',
          durationMs: 9250,
        },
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
    async (_chatId, input) => {
      sentSoundStickers.push(input);
    },
    async (milliseconds) => {
      waits.push(milliseconds);
    },
    async (input) => {
      const url = String(input);
      if (url.endsWith('one.webp')) {
        return new Response(Uint8Array.from([1, 2, 3]));
      }
      if (url.endsWith('one.ogg')) {
        return new Response(Uint8Array.from([4, 5, 6]));
      }
      throw new Error(`Unexpected asset URL ${url}`);
    }
  );

  const result = await command.handle(context(['lofi']));
  assert.deepEqual(result, { handled: true });
  assert.match(sentText[0] || '', /3 item/);
  assert.equal(sentText[0]?.endsWith(':message-id'), true);
  assert.deepEqual(sentMedia, [
    { video: { url: 'https://assets.example/two.mp4' }, gifPlayback: true },
    { image: { url: 'https://assets.example/three.png' } },
  ]);
  assert.deepEqual(sentSoundStickers, [{
    sticker: Buffer.from([1, 2, 3]),
    audio: Buffer.from([4, 5, 6]),
    durationMs: 9250,
  }]);
  assert.deepEqual(waits, [1200, 1200]);
});

test('pack reports a missing slug clearly', async () => {
  const command = new PackCommand(
    serviceWith(null, 404),
    async () => undefined,
    async () => undefined,
    async () => undefined
  );
  const result = await command.handle(context(['missing']));
  assert.match(result.menuText || '', /Pack "missing" tidak ditemukan/);
});

test('pack rejects audio items without duration before sending any media', async () => {
  const sentMedia: unknown[] = [];
  const command = new PackCommand(
    serviceWith({
      slug: 'lofi',
      count: 1,
      hasAudio: true,
      items: [{
        id: 'one',
        src: 'https://assets.example/one.webp',
        audio: 'https://assets.example/one.ogg',
      }],
    }),
    async () => undefined,
    async (_chatId, content) => { sentMedia.push(content); },
    async () => undefined
  );
  const result = await command.handle(context(['lofi']));
  assert.match(result.menuText || '', /durationMs/);
  assert.deepEqual(sentMedia, []);
});

test('pack list subcommand lists packs without requiring upload privileges', async () => {
  const command = new PackCommand(serviceWith([{
    slug: 'lofi',
    title: 'Lo-fi Sounds',
    category: 'music',
    count: 2,
    hasAudio: false,
    manifestUrl: 'https://assets.example/pack/lofi/manifest.json',
    stickers: [],
  }]), async () => undefined, async () => undefined, async () => undefined);

  const result = await command.handle(context(['list']));
  assert.match(result.menuText || '', /Lo-fi Sounds/);
});

test('pack upload stores a valid WebP and rebuilds manifests and packs list', async () => {
  const { service, uploaded, getPacksJson } = uploadService();
  const command = new PackCommand(
    service,
    async () => undefined,
    async () => undefined,
    async () => undefined
  );
  const sticker = validWebp();
  const result = await command.handle(context(['upload', 'lofi'], {
    isOwner: true,
    media: {
      mimetype: 'image/webp',
      fileLength: sticker.length,
      download: async () => sticker,
    },
  }));

  assert.match(result.menuText || '', /Berhasil menambahkan item \*01\*/);
  assert.deepEqual(uploaded.get('01.webp'), sticker);
  assert.deepEqual(uploaded.get('manifest.json') && JSON.parse(
    uploaded.get('manifest.json')?.toString() || '{}'
  ), {
    slug: 'lofi',
    count: 1,
    hasAudio: false,
    items: [{
      id: '01',
      src: 'https://supabase.example/storage/v1/object/public/assets-stickers/pack/lofi/01.webp',
    }],
  });
  assert.deepEqual(getPacksJson(), [{
    slug: 'lofi',
    title: 'Lofi',
    category: 'Sticker',
    count: 1,
    hasAudio: false,
    manifestUrl: 'https://supabase.example/storage/v1/object/public/assets-stickers/pack/lofi/manifest.json',
    stickers: [{
      id: '01',
      src: 'https://supabase.example/storage/v1/object/public/assets-stickers/pack/lofi/01.webp',
    }],
  }]);
});

test('pack upload processes video into a bounded sound sticker pair', async () => {
  const { service, uploaded } = uploadService();
  const soundSticker: SoundStickerResult = {
    sticker: validWebp(),
    audio: Buffer.from('ogg-audio'),
    durationMs: 9250,
    hasAudio: true,
  };
  const command = new PackCommand(
    service,
    async () => undefined,
    async () => undefined,
    async () => undefined,
    undefined,
    undefined,
    undefined,
    async () => soundSticker
  );
  const result = await command.handle(context(['upload', 'lofi'], {
    isOwner: true,
    media: {
      mimetype: 'video/mp4',
      fileLength: 100,
      download: async () => Buffer.from('video'),
    },
  }));

  assert.match(result.menuText || '', /Berhasil menambahkan item \*01\*/);
  assert.deepEqual(uploaded.get('01.webp'), soundSticker.sticker);
  assert.deepEqual(uploaded.get('01.ogg'), soundSticker.audio);
  const manifest = JSON.parse(uploaded.get('manifest.json')?.toString() || '{}');
  assert.equal(manifest.items[0].audio, 'https://supabase.example/storage/v1/object/public/assets-stickers/pack/lofi/01.ogg');
  assert.equal(manifest.items[0].durationMs, 9250);
});

test('pack upload rejects unauthorized users and oversized WebP before storage writes', async () => {
  let requests = 0;
  const service = new StickerPackService({
    supabaseUrl: 'https://supabase.example',
    serviceRoleKey: 'service-role-secret',
    fetchImpl: async () => {
      requests += 1;
      return new Response(null, { status: 500 });
    },
  });
  const command = new PackCommand(
    service,
    async () => undefined,
    async () => undefined,
    async () => undefined
  );
  const unauthorized = await command.handle(context(['upload', 'lofi'], {
    media: { mimetype: 'image/webp', download: async () => validWebp() },
  }));
  assert.match(unauthorized.menuText || '', /hanya dapat digunakan/);
  assert.equal(requests, 0);

  const oversizedWebp = Buffer.alloc(500_001);
  oversizedWebp.write('RIFF', 0, 'ascii');
  oversizedWebp.write('WEBP', 8, 'ascii');
  const oversized = await command.handle(context(['upload', 'lofi'], {
    isOwner: true,
    media: { mimetype: 'image/webp', download: async () => oversizedWebp },
  }));
  assert.match(oversized.menuText || '', /melebihi batas 500000 byte/);
  assert.equal(requests, 0);
});
