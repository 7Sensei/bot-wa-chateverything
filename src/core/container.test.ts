import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { PluginManager } from '../plugins/plugin-manager.js';
import { StickerPackService } from '../models/sticker-pack.service.js';
import { createBotContainer } from './container.js';

test('bot container composes stores, services, view models, plugins and router', async (t) => {
  const pluginManager = new PluginManager(path.resolve(process.cwd(), 'src', 'plugins'));
  const stickerPackService = new StickerPackService({
    fetchImpl: async () => Response.json([]),
  });
  const container = createBotContainer({
    pluginManager,
    services: { stickerPackService },
  });
  t.after(async () => {
    container.dispose();
    await pluginManager.stop();
  });

  assert.ok(container.router);
  assert.equal(container.pluginManager, pluginManager);
  assert.ok(container.stores.sessionStore);
  assert.ok(container.stores.stickerStore);
  assert.ok(container.repositories.questionRepository);
  assert.ok(container.stores.tebakStore);
  assert.equal(container.viewModels.tebakVM.timeoutMs, 300_000);
  assert.ok(container.services.footballService);
  assert.ok(container.services.bmkgService);
  assert.ok(container.services.waifuService);
  assert.ok(container.services.hokHeroService);
  assert.equal(container.services.stickerPackService, stickerPackService);
  assert.ok(container.viewModels.footballVM);
  assert.ok(container.viewModels.autoSholatVM);
  assert.ok(container.viewModels.triviaVM);
  assert.ok(container.viewModels.waifuVM);
  assert.ok(container.viewModels.mbgVM);
  for (const [name, viewModel] of Object.entries(container.viewModels)) {
    assert.ok(viewModel, `ViewModel ${name} harus dibuat`);
  }

  await pluginManager.start();
  assert.ok((await pluginManager.getCommands()).includes('bola'));
  assert.equal((await pluginManager.getCommands()).some((command) =>
    ['ff', 'freefire', 'cekff'].includes(command)
  ), false);
  assert.ok((await pluginManager.getCommands()).includes('trivia'));
  assert.ok((await pluginManager.getCommands()).includes('tebak'));
  assert.ok((await pluginManager.getCommands()).includes('cekwaifu'));
  assert.ok((await pluginManager.getCommands()).includes('waifu'));
  assert.ok((await pluginManager.getCommands()).includes('cekmbg'));
  const removedPing = await container.router.route({
    chatId: 'private@s.whatsapp.net',
    senderId: 'user@s.whatsapp.net',
    messageId: 'container-ping-removed',
    command: '',
    args: [],
    rawText: '.ping',
  });
  assert.equal(removedPing.handled, false);
  const status = await container.router.route({
    chatId: 'private@s.whatsapp.net',
    senderId: 'user@s.whatsapp.net',
    messageId: 'container-status-command',
    command: '',
    args: [],
    rawText: '.status',
  });
  assert.equal(status.handled, true);
  const packList = await container.router.route({
    chatId: 'private@s.whatsapp.net',
    senderId: 'user@s.whatsapp.net',
    messageId: 'container-pack-command',
    command: '',
    args: [],
    rawText: '.pack',
  });
  assert.equal(packList.handled, true);
  assert.match(packList.menuText || '', /Belum ada sticker pack/);
  const tebakMenu = await container.router.route({
    chatId: 'tebak-container@g.us',
    senderId: 'user@s.whatsapp.net',
    senderJid: 'user@s.whatsapp.net',
    messageId: 'container-tebak-test',
    command: '',
    args: [],
    rawText: '.tebak',
    isGroup: true,
  });
  assert.match(tebakMenu.menuText || '', /TEBAK GAMBAR/);
  assert.match(tebakMenu.menuText || '', /5 menit/);
  const triviaResult = await container.router.route({
    chatId: 'trivia-container@s.whatsapp.net',
    senderId: 'user@s.whatsapp.net',
    senderJid: 'user@s.whatsapp.net',
    messageId: 'container-trivia-test',
    command: '',
    args: [],
    rawText: '.trivia',
  });
  assert.match(triviaResult.menuText || '', /Waktu menjawab: 3 menit/);
  const result = await container.router.route({
    chatId: 'private@s.whatsapp.net',
    senderId: 'user@s.whatsapp.net',
    messageId: 'container-test',
    command: '',
    args: [],
    rawText: '.bola',
  });
  assert.equal(result.handled, true);
  assert.match(result.menuText || '', /Info Sepak Bola/);

  const secondContainer = createBotContainer({ pluginManager });
  assert.equal(secondContainer.repositories.tebakRepository, container.repositories.tebakRepository);
  assert.equal(secondContainer.services.footballService, container.services.footballService);
  const jawabCommand = await container.router.route({
    chatId: 'private@s.whatsapp.net',
    senderId: 'user@s.whatsapp.net',
    messageId: 'container-jawab-dm',
    command: '',
    args: [],
    rawText: '.jawab',
    isGroup: false,
  });
  assert.equal(jawabCommand.handled, false);
  secondContainer.dispose();

  container.dispose();
  await pluginManager.stop();
});
