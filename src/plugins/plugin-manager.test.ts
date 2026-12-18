import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { ParsedCommand } from '../utils/message-extractor.js';
import { GitHubProfileViewModel } from '../viewmodels/github-profile.vm.js';
import { MyAnimeListViewModel } from '../viewmodels/myanimelist.vm.js';
import { WaifuService } from '../models/waifu.service.js';
import { WaifuViewModel } from '../viewmodels/waifu.vm.js';
import { HokHeroService } from '../models/hok-hero.service.js';
import { MbgViewModel } from '../viewmodels/mbg.vm.js';
import { MandiViewModel } from '../viewmodels/mandi.vm.js';
import { KursViewModel } from '../viewmodels/kurs.vm.js';
import { CryptoViewModel } from '../viewmodels/crypto.vm.js';
import { SteamViewModel } from '../viewmodels/steam.vm.js';
import { TcgViewModel } from '../viewmodels/tcg.vm.js';
import { TmdbViewModel } from '../viewmodels/tmdb.vm.js';
import { IslamViewModel } from '../viewmodels/islam.vm.js';
import { AutoSholatViewModel } from '../viewmodels/auto-sholat.vm.js';
import { HolidayViewModel } from '../viewmodels/holiday.vm.js';
import { BmkgViewModel } from '../viewmodels/bmkg.vm.js';
import { PostalCodeViewModel } from '../viewmodels/postal-code.vm.js';
import { WageViewModel } from '../viewmodels/wage.vm.js';
import { CekGilaViewModel } from '../viewmodels/cek-gila.vm.js';
import { FishingViewModel } from '../viewmodels/fishing.vm.js';
import { StickerViewModel } from '../viewmodels/sticker.vm.js';
import { FishingStore } from '../stores/fishing.store.js';
import { AmongUsViewModel } from '../viewmodels/among-us.vm.js';
import { PublicPriceViewModel } from '../viewmodels/public-price.vm.js';
import { Connect4ViewModel } from '../viewmodels/connect4.vm.js';
import { SuitViewModel } from '../viewmodels/suit.vm.js';
import { AdventureViewModel } from '../viewmodels/adventure.vm.js';
import { AdventureStore } from '../stores/adventure.store.js';
import { FunCheckViewModel } from '../viewmodels/fun-check.vm.js';
import { ComedyViewModel } from '../viewmodels/comedy.vm.js';
import { SusunKataViewModel } from '../viewmodels/susun-kata.vm.js';
import { FootballViewModel } from '../viewmodels/football.vm.js';
import { TriviaViewModel } from '../viewmodels/trivia.vm.js';
import { TebakViewModel } from '../viewmodels/tebak.vm.js';
import { PluginManager } from './plugin-manager.js';
import type { PluginServices } from './plugin.types.js';

function createKursViewModel(): KursViewModel {
  return new KursViewModel({
    getRate: async (currency) => ({
      baseCode: currency,
      idrRate: 15_000,
      lastUpdateUtc: 'Fri, 11 Dec 2026 00:00:00 +0000',
    }),
  });
}

function createCryptoViewModel(): CryptoViewModel {
  return new CryptoViewModel({
    getTickerPrice: async (symbol) => ({
      name: symbol === 'BTC' ? 'Bitcoin' : 'Ethereum',
      symbol,
      usdPrice: 90_000,
      idrPrice: 1_350_000_000,
      percentChange24h: 2.5,
      lastUpdated: '2026-12-11T12:00:00Z',
    }),
    convertCrypto: async () => 0.5,
  });
}

function createSteamViewModel(): SteamViewModel {
  return new SteamViewModel({
    searchGames: async (query) => [{
      appId: 570,
      name: query,
      isFree: true,
      priceIdr: null,
      initialPriceIdr: null,
      discountPercent: 0,
    }],
    getAppInfo: async (appId) => ({
      appId,
      name: 'Counter-Strike 2',
      isFree: true,
      developers: ['Valve'],
      genres: ['Action'],
      initialPriceIdr: null,
      finalPriceIdr: null,
      initialPriceFormatted: null,
      finalPriceFormatted: null,
      discountPercent: 0,
      currentPlayers: 123_456,
    }),
    getFeaturedSpecials: async () => [{
      appId: 570,
      name: 'Discounted Game',
      discountPercent: 50,
      originalPriceIdr: 100_000,
      finalPriceIdr: 50_000,
    }],
  });
}

function createTcgViewModel(): TcgViewModel {
  const product = {
    id: '253325',
    name: 'Monkey D. Luffy',
    code: 'OP03-070',
    type: 'Character',
    tcgName: 'One Piece Card Game',
    setName: 'Pillars of Strength',
    prices: [{ printing: 'Normal', low: 1, mid: 2, high: 3, market: 2 }],
    imageUrl: 'https://cards.example/luffy.jpg',
    isSilhouette: false,
  };
  return new TcgViewModel({
    getTcgs: async () => [{ name: 'One Piece Card Game', slug: 'one-piece' }],
    getSets: async () => [{
      id: 'op03',
      name: 'Pillars of Strength',
      code: 'OP03',
      releaseDate: '2023-06-30',
    }],
    searchProducts: async () => [product],
    getProductDetail: async () => ({ ...product, attributes: { Artist: 'Eiichiro Oda' } }),
    getPriceHistory: async () => [{
      date: '2026-12-11',
      printing: 'Normal',
      market: 2,
      mid: 2.1,
    }],
  });
}

function createTmdbViewModel(): TmdbViewModel {
  const summary = {
    id: 872585,
    mediaType: 'movie' as const,
    title: 'Oppenheimer',
    year: '2023',
    overview: 'Film',
    voteAverage: 8.5,
    popularity: 20,
    imageUrl: 'https://image.tmdb.org/t/p/w342/poster.jpg',
  };
  const providers = { flatrate: ['Netflix'], rent: [], buy: [] };
  return new TmdbViewModel({
    searchMulti: async (query) => [{ ...summary, title: query }],
    getMovieDetail: async (id) => ({
      id,
      title: 'Oppenheimer',
      originalTitle: 'Oppenheimer',
      releaseDate: '2023-07-21',
      runtime: 180,
      voteAverage: 8.5,
      voteCount: 100,
      genres: ['Drama'],
      tagline: '',
      overview: 'Film',
      budget: 0,
      revenue: 0,
      cast: ['Cillian Murphy'],
      director: 'Christopher Nolan',
      trailerUrl: null,
      providers,
      posterUrl: summary.imageUrl,
    }),
    getTvDetail: async (id) => ({
      id,
      title: 'Serial Example',
      originalTitle: 'Serial Example',
      firstAirDate: '2024-01-01',
      status: 'Ended',
      seasonCount: 1,
      episodeCount: 8,
      voteAverage: 8,
      genres: ['Drama'],
      overview: 'Serial',
      cast: ['Aktor'],
      trailerUrl: null,
      providers,
      posterUrl: summary.imageUrl,
    }),
    getPersonDetail: async (id) => ({
      id,
      name: 'Aktor Example',
      knownForDepartment: 'Acting',
      birthday: null,
      placeOfBirth: null,
      biography: 'Profil',
      profileUrl: summary.imageUrl,
      popularWorks: [],
    }),
    getTrending: async () => [summary],
    getRecommendations: async () => [summary],
  }, {
    getRate: async () => ({
      baseCode: 'USD',
      idrRate: 15_000,
      lastUpdateUtc: 'today',
    }),
  });
}

function createHolidayViewModel(): HolidayViewModel {
  return new HolidayViewModel({
    getHolidaysByYear: async () => [],
    getHolidaysByMonth: async () => [],
    checkDate: async (date) => ({
      date,
      dayName: 'Kamis',
      status: 'hari_kerja',
      holidays: [],
      isWeekend: false,
    }),
    getUpcomingHolidays: async () => [],
    searchHolidays: async () => [],
    getNationalObservances: async () => [],
  });
}

function createBmkgViewModel(): BmkgViewModel {
  const earthquake = {
    tanggal: '12 Des 2026',
    jam: '09:05:55 WIB',
    dateTime: '2026-12-12T02:05:55+00:00',
    coordinates: '-8.18,118.47',
    lintang: '8.18 LS',
    bujur: '118.47 BT',
    magnitude: '3.8',
    kedalaman: '10 km',
    wilayah: '39 km utara Dompu',
    potensi: 'Tidak berpotensi tsunami',
    dirasakan: 'III Bima',
    shakemapUrl: 'https://data.bmkg.go.id/DataMKG/TEWS/20261212090555.mmi.jpg',
  };
  return new BmkgViewModel({
    getLatestEarthquake: async () => earthquake,
    getRecentEarthquakes: async () => [earthquake],
    getFeltEarthquakes: async () => [earthquake],
    getWeatherForecast: async () => ({
      location: {
        adm4: '33.18.11.2001',
        provinsi: 'Jawa Tengah',
        kotkab: 'Kabupaten Pati',
        kecamatan: 'Gembong',
        desa: 'Baleadi',
        timezone: 'Asia/Jakarta',
      },
      forecasts: [],
    }),
    getWeatherWarnings: async () => [],
  });
}

function createPostalCodeViewModel(): PostalCodeViewModel {
  const entry = {
    postalCode: '10110',
    village: 'Gambir',
    district: 'Gambir',
    regency: 'Kota Administrasi Jakarta Pusat',
    province: 'DKI Jakarta',
  };
  return new PostalCodeViewModel({
    lookupByPostalCode: async () => [entry],
    searchByArea: async () => [entry],
    listProvinces: async () => ['DKI Jakarta', 'Jawa Tengah'],
    listRegencies: async (province) => [`Kabupaten ${province || 'Pati'}`],
  });
}

function createWageViewModel(): WageViewModel {
  const record = {
    year: 2026,
    provinceCode: '33',
    provinceName: 'Jawa Tengah',
    amountIdr: 2_327_386,
    sourceInstrument: 'Keputusan Gubernur Jawa Tengah Tahun 2025',
    effectiveDate: '2026-01-01',
  };
  const detail = {
    ...record,
    previousYear: 2025,
    previousAmountIdr: 2_169_349,
    increaseIdr: 158_037,
    increasePercent: 7.28,
  };
  return new WageViewModel({
    getAllUmp: async () => [record],
    getProvinceUmpDetail: async () => detail,
    getProvinceUmpHistory: async () => [{
      ...detail,
      previousYear: 2025,
    }],
    getRegencyUmk: async () => ({
      regencyCode: '33.19',
      regencyName: 'Kabupaten Kudus',
      provinceCode: '33',
      provinceName: 'Jawa Tengah',
      umk: {
        ...record,
        regencyCode: '33.19',
        regencyName: 'Kabupaten Kudus',
      },
      history: [],
    }),
  });
}

function createPublicPriceViewModel(): PublicPriceViewModel {
  return new PublicPriceViewModel({
    getFoodCommodities: async () => [{
      code: 'beras',
      nameId: 'Beras',
      nameEn: 'Rice',
      unit: 'Rp/kg',
      markets: ['tradisional'],
      items: [],
    }],
    findProvince: async () => null,
    getLatestFoodPrices: async () => ({
      source: 'PIHPS',
      sourceInstrument: 'PIHPS',
      sourceUrl: 'https://example.test/food',
      unit: 'Rp/kg',
      priceType: 'province value',
      market: null,
      observedOnMax: '2026-12-11',
      national: [],
      prices: [],
    }),
    getHetPrices: async () => [],
    getFuelPrices: async () => [],
    getOjolTariffs: async () => [],
    formatRupiah: (amount) => `Rp ${amount}`,
  });
}

const delay = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

const context: ParsedCommand = {
  chatId: 'private@s.whatsapp.net',
  senderId: '6281234567890@s.whatsapp.net',
  messageId: 'message-id',
  command: 'testcmd',
  args: [],
  rawText: '.testcmd',
};

test('plugin manager loads commands and hot-reloads updated plugin modules', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'bot-plugins-'));
  const pluginPath = path.join(directory, 'test.plugin.ts');
  const manager = new PluginManager(directory);
  const services = {
    stickerVM: new StickerViewModel(),
    githubVM: new GitHubProfileViewModel(),
    myAnimeListVM: new MyAnimeListViewModel('test-client-id'),
    waifuVM: new WaifuViewModel(new WaifuService()),
    mbgVM: new MbgViewModel(new HokHeroService({
      config: {
        supabaseUrl: 'https://supabase.example',
        supabaseAnonKey: 'eyJ.test.key',
        supabaseHokBucket: 'assets-hok-female',
        supabaseHokPrefix: 'heroes',
      },
      fetchImpl: async () => new Response('[]', { headers: { 'content-type': 'application/json' } }),
    })),
    mandiVM: new MandiViewModel(),
    kursVM: createKursViewModel(),
    cryptoVM: createCryptoViewModel(),
    steamVM: createSteamViewModel(),
    tcgVM: createTcgViewModel(),
    tmdbVM: createTmdbViewModel(),
    islamVM: new IslamViewModel(),
    autoSholatVM: new AutoSholatViewModel(),
    holidayVM: createHolidayViewModel(),
    bmkgVM: createBmkgViewModel(),
    postalCodeVM: createPostalCodeViewModel(),
    wageVM: createWageViewModel(),
    cekGilaVM: new CekGilaViewModel(() => 0.5),
    fishingVM: new FishingViewModel(
      new FishingStore(path.join(directory, 'data', 'fishing.json')),
      () => 100_000,
      () => 0.2
    ),
    amongUsVM: new AmongUsViewModel(),
    publicPriceVM: createPublicPriceViewModel(),
    triviaVM: new TriviaViewModel(),
    connect4VM: new Connect4ViewModel(),
    suitVM: new SuitViewModel(),
    adventureVM: new AdventureViewModel(
      new AdventureStore(path.join(directory, 'data', 'adventure.json'))
    ),
    funCheckVM: new FunCheckViewModel(() => 0.5),
    comedyVM: new ComedyViewModel(() => 0),
    susunKataVM: new SusunKataViewModel(() => 0),
    footballVM: new FootballViewModel(),
    tebakVM: new TebakViewModel(),
  };

  t.after(async () => {
    await manager.stop();
    await rm(directory, { recursive: true, force: true });
  });

  const writePlugin = (text: string) => writeFile(
    pluginPath,
    `export default {
      name: "test-plugin",
      commands: ["testcmd"],
      menuEntries: [{
        command: "testcmd",
        category: "Testing",
        description: "Test plugin command.",
        groupOnly: true
      }],
      requiresGroupMetadata: ["testcmd"],
      handle: async () => ({ isMenu: true, menuText: "${text}" })
    };`
  );
  await writePlugin('version-one');
  await manager.start();
  assert.equal((await manager.dispatch('testcmd', context, services))?.menuText, 'version-one');
  assert.equal(manager.requiresGroupMetadata('testcmd'), true);
  assert.deepEqual(await manager.getCommands(), ['testcmd']);
  assert.deepEqual(await manager.getMenuEntries(), [{
    command: 'testcmd',
    category: 'Testing',
    description: 'Test plugin command.',
    groupOnly: true,
  }]);

  await writePlugin('version-two');
  const deadline = Date.now() + 5000;
  let latest: string | undefined;
  let dispatchAttempt = 0;
  while (Date.now() < deadline && latest !== 'version-two') {
    latest = (await manager.dispatch('testcmd', {
      ...context,
      chatId: `reload-${dispatchAttempt++}@s.whatsapp.net`,
    }, services))?.menuText;
    if (latest !== 'version-two') await delay(50);
  }
  assert.equal(latest, 'version-two');
});

test('plugin manager enforces declarative group and admin guards before plugin execution', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'bot-plugin-guards-'));
  const manager = new PluginManager(directory);
  const pluginPath = path.join(directory, 'guards.plugin.ts');
  const services = {} as PluginServices;
  t.after(async () => {
    await manager.stop();
    await rm(directory, { recursive: true, force: true });
  });

  await writeFile(pluginPath, `let executions = 0;
    export default {
      name: "guard-test",
      commands: ["group", "admin", "botadmin", "owner", "limited", "independent", "private"],
      guards: { groupOnly: true },
      commandGuards: {
        admin: { groupOnly: false, adminOnly: true },
        botadmin: { groupOnly: false, botAdminRequired: true },
        owner: { groupOnly: false, ownerOnly: true },
        limited: { groupOnly: false, cooldownMs: 3000 },
        independent: { groupOnly: false, cooldownMs: 3000 },
        private: { groupOnly: false }
      },
      handle: async (context) => ({
        isMenu: true,
        menuText: "executed-" + (++executions) + "-" + context.command
      })
    };`);
  await manager.start();
  assert.equal(manager.requiresGroupMetadata('admin'), true);
  assert.equal(manager.requiresGroupMetadata('group'), false);

  const base = {
    chatId: 'private@s.whatsapp.net',
    senderId: 'user@s.whatsapp.net',
    senderJid: 'user@s.whatsapp.net',
    messageId: 'guard-test',
    command: '',
    args: [],
    rawText: '',
  };
  const groupBlocked = await manager.dispatch('group', {
    ...base,
    command: 'group',
    isGroup: false,
  }, services);
  assert.equal(groupBlocked?.menuText, 'Perintah ini hanya dapat digunakan di dalam grup.');
  const groupAllowed = await manager.dispatch('group', {
    ...base,
    chatId: 'group@g.us',
    command: 'group',
    isGroup: true,
  }, services);
  assert.equal(groupAllowed?.menuText, 'executed-1-group');

  const senderBlocked = await manager.dispatch('admin', {
    ...base,
    chatId: 'group@g.us',
    command: 'admin',
    isGroup: true,
    isSenderAdmin: false,
  }, services);
  assert.equal(senderBlocked?.menuText, 'Perintah ini hanya dapat digunakan oleh admin grup.');
  const senderAllowed = await manager.dispatch('admin', {
    ...base,
    chatId: 'group@g.us',
    command: 'admin',
    isGroup: true,
    isSenderAdmin: true,
  }, services);
  assert.equal(senderAllowed?.menuText, 'executed-2-admin');

  const botBlocked = await manager.dispatch('botadmin', {
    ...base,
    chatId: 'group@g.us',
    command: 'botadmin',
    isGroup: true,
    isBotAdmin: false,
  }, services);
  assert.equal(
    botBlocked?.menuText,
    'Bot perlu dijadikan admin grup terlebih dahulu untuk menjalankan perintah ini.'
  );
  const botAllowed = await manager.dispatch('botadmin', {
    ...base,
    chatId: 'group@g.us',
    command: 'botadmin',
    isGroup: true,
    isBotAdmin: true,
  }, services);
  assert.equal(botAllowed?.menuText, 'executed-3-botadmin');
  const ownerBlocked = await manager.dispatch('owner', {
    ...base,
    chatId: 'group@g.us',
    command: 'owner',
    isGroup: true,
    isGroupAdmin: true,
    isOwner: false,
  }, services);
  assert.equal(ownerBlocked?.menuText, 'Perintah ini hanya dapat digunakan oleh owner bot.');
  const ownerAllowed = await manager.dispatch('owner', {
    ...base,
    chatId: 'group@g.us',
    command: 'owner',
    isGroup: true,
    isGroupAdmin: false,
    isOwner: true,
  }, services);
  assert.equal(ownerAllowed?.menuText, 'executed-4-owner');
  const overrideAllowed = await manager.dispatch('private', {
    ...base,
    command: 'private',
    isGroup: false,
  }, services);
  assert.equal(overrideAllowed?.menuText, 'executed-5-private');
});

test('plugin manager enforces per-user and per-command cooldowns with injected time', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'bot-plugin-cooldown-'));
  let now = 1_000;
  const manager = new PluginManager(directory, undefined, () => now);
  const pluginPath = path.join(directory, 'cooldown.plugin.ts');
  const services = {} as PluginServices;
  t.after(async () => {
    await manager.stop();
    await rm(directory, { recursive: true, force: true });
  });

  await writeFile(pluginPath, `let executions = 0;
    export default {
      name: "cooldown-test",
      commands: ["limited", "independent"],
      commandGuards: {
        limited: { cooldownMs: 3000 },
        independent: { cooldownMs: 3000 }
      },
      handle: async (context) => ({
        isMenu: true,
        menuText: "executed-" + (++executions) + "-" + context.command
      })
    };`);
  await manager.start();

  const dispatch = (command: string, senderJid: string) => manager.dispatch(command, {
    chatId: 'private@s.whatsapp.net',
    senderId: senderJid,
    senderJid,
    messageId: `${command}-${senderJid}`,
    command,
    args: [],
    rawText: `.${command}`,
  }, services);

  assert.equal((await dispatch('limited', 'user-a@s.whatsapp.net'))?.menuText, 'executed-1-limited');
  assert.equal(
    (await dispatch('limited', 'user-a@s.whatsapp.net'))?.menuText,
    'Tunggu 3 detik lagi sebelum memakai perintah ini.'
  );
  assert.equal((await dispatch('limited', 'user-b@s.whatsapp.net'))?.menuText, 'executed-2-limited');
  assert.equal(
    (await dispatch('independent', 'user-a@s.whatsapp.net'))?.menuText,
    'executed-3-independent'
  );

  now += 3_000;
  assert.equal((await dispatch('limited', 'user-a@s.whatsapp.net'))?.menuText, 'executed-4-limited');
});

test('plugin manager limits plugin executions to five per chat in a rolling five-second window', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'bot-plugin-rate-limit-'));
  let now = 1_000;
  const manager = new PluginManager(directory, undefined, () => now);
  const pluginPath = path.join(directory, 'rate-limit.plugin.ts');
  const services = {} as PluginServices;
  t.after(async () => {
    await manager.stop();
    await rm(directory, { recursive: true, force: true });
  });

  await writeFile(pluginPath, `let executions = 0;
    export default {
      name: "rate-limit-test",
      commands: ["first", "second"],
      handle: async (context) => ({
        isMenu: true,
        menuText: "executed-" + (++executions) + "-" + context.command
      })
    };`);
  await manager.start();

  const dispatch = (command: string, chatId: string, senderJid: string) =>
    manager.dispatch(command, {
      chatId,
      senderId: senderJid,
      senderJid,
      messageId: `${command}-${senderJid}`,
      command,
      args: [],
      rawText: `.${command}`,
    }, services);

  const chatId = 'group@g.us';
  for (let index = 0; index < 5; index++) {
    const result = await dispatch(
      index % 2 === 0 ? 'first' : 'second',
      chatId,
      `user-${index}@s.whatsapp.net`
    );
    assert.match(result?.menuText ?? '', /^executed-/);
  }
  assert.equal(
    (await dispatch('first', chatId, 'user-6@s.whatsapp.net'))?.menuText,
    'Terlalu banyak perintah di chat ini. Coba lagi dalam beberapa detik.'
  );
  assert.equal(
    (await dispatch('first', 'another-group@g.us', 'user-6@s.whatsapp.net'))?.menuText,
    'executed-6-first'
  );

  now += 5_000;
  assert.equal(
    (await dispatch('second', chatId, 'user-6@s.whatsapp.net'))?.menuText,
    'executed-7-second'
  );
});

test('built-in command plugins register metadata requirements and mandi works in private chats', async (t) => {
  let timeOffset = 0;
  const manager = new PluginManager(
    path.resolve(process.cwd(), 'src', 'plugins'),
    undefined,
    () => Date.now() + timeOffset++ * 5_000
  );
  t.after(() => manager.stop());
  const fishingDirectory = await mkdtemp(path.join(os.tmpdir(), 'fishing-plugin-test-'));
  t.after(() => rm(fishingDirectory, { recursive: true, force: true }));
  const amongUsVM = new AmongUsViewModel(
    () => 0,
    async () => undefined,
    async () => true
  );
  t.after(() => amongUsVM.dispose());
  const connect4VM = new Connect4ViewModel();
  const suitVM = new SuitViewModel();
  const adventureVM = new AdventureViewModel(
    new AdventureStore(path.join(fishingDirectory, 'adventure.json'))
  );
  const funCheckVM = new FunCheckViewModel(() => 0.5);
  const comedyVM = new ComedyViewModel(() => 0);
  const susunKataVM = new SusunKataViewModel(() => 0);
  t.after(() => connect4VM.dispose());
  t.after(() => suitVM.dispose());
  t.after(() => susunKataVM.dispose());

  await manager.start();
  assert.equal(manager.requiresGroupMetadata('gc-close'), true);
  assert.equal(manager.requiresGroupMetadata('join'), false);
  assert.equal(manager.requiresGroupMetadata('autosholat'), true);
  assert.equal(manager.requiresGroupMetadata('autoadzan'), true);
  assert.equal(manager.requiresGroupMetadata('c4'), false);
  assert.equal(manager.requiresGroupMetadata('siapa'), false);
  assert.equal(manager.requiresGroupMetadata('ship'), false);
  assert.equal(manager.requiresGroupMetadata('ghstalk'), false);
  assert.equal(manager.requiresGroupMetadata('anime'), false);
  assert.equal(manager.requiresGroupMetadata('animeinfo'), false);
  assert.equal(manager.requiresGroupMetadata('topanime'), false);
  assert.equal(manager.requiresGroupMetadata('seasonal'), false);
  assert.equal(manager.requiresGroupMetadata('manga'), false);
  assert.equal(manager.requiresGroupMetadata('mangainfo'), false);
  assert.equal(manager.requiresGroupMetadata('topmanga'), false);
  const commands = await manager.getCommands();
  const menuEntries = await manager.getMenuEntries();
  const menuCommands = menuEntries.flatMap((entry) => [entry.command, ...(entry.aliases ?? [])]);
  assert.equal(new Set(menuCommands).size, menuCommands.length);
  assert.ok(menuEntries.every((entry) => typeof entry.icon === 'string' && entry.icon.length > 0));
  assert.deepEqual(
    commands.filter((command) => !menuCommands.includes(command)),
    []
  );
  assert.equal(menuEntries.find((entry) => entry.command === 'islam')?.icon, '🕌');
  assert.equal(menuEntries.find((entry) => entry.command === 'quran')?.icon, '📖');
  assert.equal(menuEntries.find((entry) => entry.command === 'ship')?.groupOnly, true);
  assert.equal(commands.some((command) =>
    ['ip', 'iplookup', 'ipbot', 'botip'].includes(command)
  ), false);
  assert.equal(commands.includes('mandi'), true);
  assert.equal(commands.includes('kurs'), true);
  assert.equal(commands.includes('valas'), true);
  assert.equal(commands.includes('crypto'), true);
  assert.equal(commands.includes('koin'), true);
  assert.equal(commands.includes('coin'), true);
  assert.equal(commands.includes('steam'), true);
  assert.equal(commands.includes('tcg'), true);
  assert.equal(commands.includes('card'), true);
  assert.equal(commands.includes('kartu'), true);
  assert.equal(commands.includes('tmdb'), true);
  assert.equal(commands.includes('film'), true);
  assert.equal(commands.includes('movie'), true);
  assert.equal(commands.includes('series'), true);
  assert.equal(commands.includes('trivia'), true);
  assert.equal(commands.includes('tebak'), true);
  assert.equal(commands.includes('petunjuk'), true);
  const triviaMenu = await manager.getMenuEntries();
  assert.ok(triviaMenu.some((entry) =>
    entry.command === 'trivia' && /3 menit/.test(entry.description)
  ));
  const tebakMenu = await manager.getMenuEntries();
  assert.ok(tebakMenu.some((entry) =>
    entry.command === 'tebak' && entry.groupOnly === true && /5 menit/.test(entry.description)
  ));
  assert.ok(tebakMenu.some((entry) =>
    entry.command === 'petunjuk' && entry.groupOnly === true
  ));
  for (const command of [
    'islam', 'muslim', 'islami', 'sholat', 'jadwalsholat', 'imsak',
    'quran', 'alquran', 'ayat', 'surat', 'surah', 'hadis', 'hadits',
    'arbain', 'husna', 'asmaulhusna', 'hijriah', 'kalender', 'hijri',
    'kiblat', 'qibla',
  ]) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['kodepos', 'pos', 'postal', 'cekkodepos']) {
    assert.equal(commands.includes(command), true);
  }
  assert.equal(commands.includes('autosholat'), true);
  assert.equal(commands.includes('autoadzan'), true);
  for (const command of ['libur', 'harilibur', 'tanggalmerah', 'cuti']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of [
    'bmkg', 'gempa', 'infogempa', 'cuaca', 'prakiraancuaca', 'nowcast', 'peringatancuaca',
  ]) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['ump', 'umk', 'umr', 'upah']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['cekgila', 'gila']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['mancing', 'topmancing', 'tasikan']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['amongus', 'au', 'impostor', 'vote', 'tuduh']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of [
    'sembako', 'pangan', 'hargapangan', 'het', 'bbm', 'ojol', 'tarifojol',
  ]) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['c4', 'connect4', 'empatsebaris']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['suit', 'rps', 'janken']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['berburu', 'duel', 'topberburu']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of [
    'cekkhodam', 'cekjodoh', 'cekbucin',
    'ceksultan', 'ceksabar', 'apakah', 'kapan', 'cekiman',
    'cekmasadepan', 'cekkaya', 'cekmental', 'cekstress', 'cekhoki',
  ]) {
    assert.equal(commands.includes(command), true);
  }
  for (const removedCommand of [
    'ff', 'freefire', 'cekff', 'adventure', 'hunt',
    'pancing', 'fishing', 'khodam', 'jodoh', 'cekdosa',
  ]) {
    assert.equal(commands.includes(removedCommand), false);
  }
  for (const command of ['hilih', 'mock', 'spongebob', 'roast', 'gombal', 'pantun', 'siapa', 'ship']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['susunkata', 'acakata']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['bola', 'klasemen', 'jadwalbola', 'skorbola']) {
    assert.equal(commands.includes(command), true);
  }
  for (const command of ['cekwaifu', 'waifu']) {
    assert.equal(commands.includes(command), true);
  }
  assert.equal(commands.includes('cekmbg'), true);

  let waifuApiAvailable = false;
  const hokHeroService = new HokHeroService({
    config: {
      supabaseUrl: 'https://supabase.example',
      supabaseAnonKey: 'sb_publishable_test',
      supabaseHokBucket: 'assets-hok-female',
      supabaseHokPrefix: 'heroes',
    },
    fetchImpl: async () => new Response(JSON.stringify([
      { id: null, name: 'Angela' },
      { id: 'skin-id', name: '0.jpg' },
    ]), { headers: { 'content-type': 'application/json' } }),
    random: () => 0,
  });
  const services = {
    stickerVM: new StickerViewModel(),
    githubVM: new GitHubProfileViewModel(),
    myAnimeListVM: new MyAnimeListViewModel('test-client-id'),
    waifuVM: new WaifuViewModel(new WaifuService({
      fetchImpl: async (_input, init) => {
        if (!waifuApiAvailable || init?.method !== 'POST') {
          return new Response('{}', { status: 503 });
        }
        return new Response(JSON.stringify({
          data: {
            Page: {
              characters: [{
                id: 17,
                name: { full: 'Sakura', native: '桜' },
                gender: 'Female',
                favourites: 123,
                siteUrl: 'https://anilist.co/character/17',
                image: { large: 'https://images.example/sakura.jpg' },
                media: { nodes: [] },
              }],
            },
          },
        }), { headers: { 'content-type': 'application/json' } });
      },
    })),
    mbgVM: new MbgViewModel(hokHeroService, () => 0),
    mandiVM: new MandiViewModel(),
    kursVM: createKursViewModel(),
    cryptoVM: createCryptoViewModel(),
    steamVM: createSteamViewModel(),
    tcgVM: createTcgViewModel(),
    tmdbVM: createTmdbViewModel(),
    islamVM: new IslamViewModel(),
    autoSholatVM: new AutoSholatViewModel(),
    holidayVM: createHolidayViewModel(),
    bmkgVM: createBmkgViewModel(),
    postalCodeVM: createPostalCodeViewModel(),
    wageVM: createWageViewModel(),
    cekGilaVM: new CekGilaViewModel(() => 0.5),
    fishingVM: new FishingViewModel(
      new FishingStore(path.join(fishingDirectory, 'fishing.json')),
      () => 100_000,
      () => 0.2
    ),
    amongUsVM,
    publicPriceVM: createPublicPriceViewModel(),
    triviaVM: new TriviaViewModel(),
    connect4VM,
    suitVM,
    adventureVM,
    funCheckVM,
    comedyVM,
    susunKataVM,
    footballVM: new FootballViewModel(),
    tebakVM: new TebakViewModel(),
  };
  const mbgReply = await manager.dispatch('cekmbg', {
    ...context,
    command: 'cekmbg',
    mentionedJids: ['628111@s.whatsapp.net'],
    quotedSenderJid: '628222@s.whatsapp.net',
  }, services);
  assert.match(mbgReply?.menuText || '', /@628111/);
  assert.deepEqual(mbgReply?.mentions, ['628111@s.whatsapp.net']);
  assert.match(mbgReply?.imageUrl || '', /assets-hok-female\/heroes\/Angela\/0\.jpg/);

  const missingMbgConfig = {
    ...services,
    mbgVM: new MbgViewModel(new HokHeroService({
      config: {
        supabaseUrl: '',
        supabaseAnonKey: '',
        supabaseHokBucket: '',
        supabaseHokPrefix: 'heroes',
      },
    })),
  };
  const unavailableMbg = await manager.dispatch('cekmbg', {
    ...context,
    command: 'cekmbg',
  }, missingMbgConfig);
  assert.match(unavailableMbg?.menuText || '', /Maaf.*SUPABASE_URL/);
  assert.equal(unavailableMbg?.imageUrl, undefined);

  for (const removedCommand of [
    'adventure', 'hunt', 'pancing', 'fishing', 'khodam', 'jodoh', 'cekdosa',
  ]) {
    assert.equal(await manager.dispatch(removedCommand, {
      ...context,
      command: removedCommand,
    }, services), null);
  }
  const privateTebak = await manager.dispatch('tebak', {
    ...context,
    command: 'tebak',
    args: [],
  }, services);
  assert.match(privateTebak?.menuText || '', /hanya dapat digunakan di dalam grup/i);
  const privateHint = await manager.dispatch('petunjuk', {
    ...context,
    command: 'petunjuk',
    args: [],
  }, services);
  assert.match(privateHint?.menuText || '', /hanya dapat digunakan di dalam grup/i);
  const privateWho = await manager.dispatch('siapa', {
    ...context,
    command: 'siapa',
    isGroup: false,
  }, services);
  assert.match(privateWho?.menuText || '', /hanya dapat digunakan di dalam grup/i);
  const privateShip = await manager.dispatch('ship', {
    ...context,
    command: 'ship',
    isGroup: false,
  }, services);
  assert.match(privateShip?.menuText || '', /hanya dapat digunakan di dalam grup/i);
  const unavailableWaifu = await manager.dispatch('cekwaifu', {
    ...context,
    command: 'cekwaifu',
    args: [],
  }, services);
  assert.match(unavailableWaifu?.menuText || '', /data waifu sedang tidak bisa diambil/i);
  assert.equal(unavailableWaifu?.imageUrl, undefined);
  waifuApiAvailable = true;
  const quotedWaifuJid = '6289988776655:7@s.whatsapp.net';
  const quotedWaifu = await manager.dispatch('cekwaifu', {
    ...context,
    command: 'cekwaifu',
    args: [],
    quotedSenderJid: quotedWaifuJid,
  }, services);
  assert.match(quotedWaifu?.menuText || '', /Cek Waifu: @6289988776655/);
  assert.deepEqual(quotedWaifu?.mentions, [quotedWaifuJid]);
  const targetJid = '6282222222222@s.whatsapp.net';
  const imanResult = await manager.dispatch('cekiman', {
    ...context,
    command: 'cekiman',
    args: [],
    mentionedJids: [targetJid],
  }, services);
  assert.deepEqual(imanResult?.mentions, [targetJid]);
  const whoResult = await manager.dispatch('siapa', {
    ...context,
    command: 'siapa',
    args: ['yang paling sering utang?'],
    isGroup: true,
    groupParticipantJids: [context.senderId, targetJid],
  }, services);
  assert.deepEqual(whoResult?.mentions, [context.senderId]);
  const shipResult = await manager.dispatch('ship', {
    ...context,
    command: 'ship',
    isGroup: true,
    groupParticipantJids: [
      context.senderId,
      targetJid,
      '6283333333333@s.whatsapp.net',
    ],
  }, services);
  assert.equal(shipResult?.mentions?.length, 2);
  assert.notEqual(shipResult?.mentions?.[0], shipResult?.mentions?.[1]);
  const footballGuide = await manager.dispatch('bola', {
    ...context,
    command: 'bola',
    args: [],
  }, services);
  assert.match(footballGuide?.menuText || '', /Info Sepak Bola/);
  assert.match(footballGuide?.menuText || '', /Sumber: ESPN Soccer/);
  const fishingHelp = await manager.dispatch('mancing', {
    ...context,
    command: 'mancing',
    args: ['help'],
    senderJid: context.senderId,
    senderName: 'Pemancing',
  }, services);
  assert.match(fishingHelp?.menuText || '', /Mancing Mania — Panduan/);
  const fishingLeaderboard = await manager.dispatch('topmancing', {
    ...context,
    command: 'topmancing',
    args: [],
    senderJid: context.senderId,
  }, services);
  assert.match(fishingLeaderboard?.menuText || '', /Belum ada pemancing/);
  const fishingBag = await manager.dispatch('tasikan', {
    ...context,
    command: 'tasikan',
    args: [],
    senderJid: context.senderId,
  }, services);
  assert.match(fishingBag?.menuText || '', /Tas Pemancing/);
  const amongUsHelp = await manager.dispatch('au', {
    ...context,
    command: 'au',
    args: ['help'],
    isGroup: true,
  }, services);
  assert.match(amongUsHelp?.menuText || '', /Among Us — Panduan/);
  const cekGilaReply = await manager.dispatch('cekgila', {
    ...context,
    command: 'cekgila',
    args: [],
    mentionedJids: ['6281111111111@s.whatsapp.net'],
    senderJid: context.senderId,
    senderName: 'Pengirim',
  }, services);
  assert.match(cekGilaReply?.menuText || '', /Target: @6281111111111/);
  assert.deepEqual(cekGilaReply?.mentions, ['6281111111111@s.whatsapp.net']);
  const khodamReply = await manager.dispatch('cekkhodam', {
    ...context,
    command: 'cekkhodam',
    args: [],
    mentionedJids: ['6281111111111@s.whatsapp.net'],
    senderJid: context.senderId,
  }, services);
  assert.match(khodamReply?.menuText || '', /Khodam @6281111111111/);
  assert.deepEqual(khodamReply?.mentions, ['6281111111111@s.whatsapp.net']);
  const jodohReply = await manager.dispatch('cekjodoh', {
    ...context,
    command: 'cekjodoh',
    args: ['Budi', '&', 'Siti'],
  }, services);
  assert.match(jodohReply?.menuText || '', /Budi 💘 Siti/);
  const apakahReply = await manager.dispatch('apakah', {
    ...context,
    command: 'apakah',
    args: ['besok', 'hujan?'],
  }, services);
  assert.match(apakahReply?.menuText || '', /Pertanyaan: besok hujan\?/);
  const hilihReply = await manager.dispatch('hilih', {
    ...context,
    command: 'hilih',
    args: [],
    quotedText: 'Aku suka kamu',
  }, services);
  assert.match(hilihReply?.menuText || '', /Iki siki kimi/);
  const siapaReply = await manager.dispatch('siapa', {
    ...context,
    chatId: 'group@g.us',
    command: 'siapa',
    args: ['yang', 'paling', 'lucu?'],
    isGroup: true,
    groupParticipantJids: ['6281111111111@s.whatsapp.net'],
  }, services);
  assert.match(siapaReply?.menuText || '', /yang paling lucu/);
  assert.deepEqual(siapaReply?.mentions, ['6281111111111@s.whatsapp.net']);
  const susunKataReply = await manager.dispatch('susunkata', {
    ...context,
    chatId: 'group@g.us',
    command: 'susunkata',
    args: [],
    isGroup: true,
  }, services);
  assert.match(susunKataReply?.menuText || '', /Susun Kata/);
  const islamReply = await manager.dispatch('islam', {
    ...context,
    command: 'islam',
    args: [],
  }, services);
  assert.match(islamReply?.menuText || '', /Fitur Islami & Ibadah/);
  const autoSholatReply = await manager.dispatch('autoadzan', {
    ...context,
    chatId: 'group@g.us',
    command: 'autoadzan',
    args: ['help'],
    isGroup: true,
    isGroupAdmin: true,
    isSenderAdmin: true,
  }, services);
  assert.match(autoSholatReply?.menuText || '', /Pengingat Sholat Otomatis/);
  const holidayReply = await manager.dispatch('libur', {
    ...context,
    command: 'libur',
    args: ['help'],
  }, services);
  assert.match(holidayReply?.menuText || '', /Panduan Hari Libur Indonesia/);
  const bmkgReply = await manager.dispatch('bmkg', {
    ...context,
    command: 'bmkg',
    args: [],
  }, services);
  assert.match(bmkgReply?.menuText || '', /Informasi Cuaca & Gempa BMKG/);
  const earthquakeReply = await manager.dispatch('gempa', {
    ...context,
    command: 'gempa',
    args: [],
  }, services);
  assert.match(earthquakeReply?.menuText || '', /Potensi tsunami/);
  assert.equal(earthquakeReply?.imageUrl, 'https://data.bmkg.go.id/DataMKG/TEWS/20261212090555.mmi.jpg');
  const postalHelpReply = await manager.dispatch('kodepos', {
    ...context,
    command: 'kodepos',
    args: [],
  }, services);
  assert.match(postalHelpReply?.menuText || '', /Panduan Kode Pos Indonesia/);
  const postalReply = await manager.dispatch('pos', {
    ...context,
    command: 'pos',
    args: ['10110'],
  }, services);
  assert.match(postalReply?.menuText || '', /\*10110\*/);
  assert.match(postalReply?.menuText || '', /Gambir/);
  const wageHelpReply = await manager.dispatch('ump', {
    ...context,
    command: 'ump',
    args: ['help'],
  }, services);
  assert.match(wageHelpReply?.menuText || '', /Panduan UMP\/UMK Indonesia/);
  const umkReply = await manager.dispatch('umk', {
    ...context,
    command: 'umk',
    args: ['Kudus'],
  }, services);
  assert.match(umkReply?.menuText || '', /UMK Kabupaten Kudus/);
  assert.match(umkReply?.menuText || '', /Sumber: Refnusa/);
  const publicPriceHelp = await manager.dispatch('sembako', {
    ...context,
    command: 'sembako',
    args: [],
  }, services);
  assert.match(publicPriceHelp?.menuText || '', /Panduan Harga Pangan/);
  const hetReply = await manager.dispatch('het', {
    ...context,
    command: 'het',
    args: [],
  }, services);
  assert.match(hetReply?.menuText || '', /Sumber: Refnusa/);
  const connect4HelpReply = await manager.dispatch('c4', {
    ...context,
    command: 'c4',
    args: [],
    isGroup: true,
  }, services);
  assert.match(connect4HelpReply?.menuText || '', /Tantang lawan/);
  const suitHelpReply = await manager.dispatch('suit', {
    ...context,
    command: 'suit',
    args: [],
    isGroup: true,
  }, services);
  assert.match(suitHelpReply?.menuText || '', /Tantang lawan/);
  const adventureHelp = await manager.dispatch('berburu', {
    ...context,
    command: 'berburu',
    args: ['help'],
  }, services);
  assert.match(adventureHelp?.menuText || '', /RPG Berburu — Panduan/);
  const adventureTop = await manager.dispatch('topberburu', {
    ...context,
    command: 'topberburu',
    args: [],
  }, services);
  assert.match(adventureTop?.menuText || '', /Belum ada petualang/);
  const kursReply = await manager.dispatch('kurs', {
    ...context,
    command: 'kurs',
    args: ['USD', '100'],
  }, services);
  assert.match(kursReply?.menuText || '', /USD\/IDR/);
  assert.match(kursReply?.menuText || '', /1\.500\.000/);
  const valasReply = await manager.dispatch('valas', {
    ...context,
    command: 'valas',
    args: ['SGD'],
  }, services);
  assert.match(valasReply?.menuText || '', /SGD\/IDR/);
  const cryptoReply = await manager.dispatch('crypto', {
    ...context,
    command: 'crypto',
    args: [],
  }, services);
  assert.match(cryptoReply?.menuText || '', /Bitcoin \(BTC\)/);
  const koinReply = await manager.dispatch('koin', {
    ...context,
    command: 'koin',
    args: ['ETH'],
  }, services);
  assert.match(koinReply?.menuText || '', /Ethereum \(ETH\)/);
  const steamReply = await manager.dispatch('steam', {
    ...context,
    command: 'steam',
    args: ['Dota', '2'],
  }, services);
  assert.match(steamReply?.menuText || '', /Dota 2/);
  const steamAppReply = await manager.dispatch('steam', {
    ...context,
    command: 'steam',
    args: ['730'],
  }, services);
  assert.match(steamAppReply?.menuText || '', /Counter-Strike 2/);
  const steamSaleReply = await manager.dispatch('steam', {
    ...context,
    command: 'steam',
    args: ['diskon'],
  }, services);
  assert.match(steamSaleReply?.menuText || '', /Discounted Game/);
  const tcgReply = await manager.dispatch('tcg', {
    ...context,
    command: 'tcg',
    args: ['one-piece', 'luffy'],
  }, services);
  assert.match(tcgReply?.menuText || '', /Monkey D\. Luffy/);
  const cardReply = await manager.dispatch('card', {
    ...context,
    command: 'card',
    args: ['detail', '253325'],
  }, services);
  assert.match(cardReply?.menuText || '', /Eiichiro Oda/);
  assert.equal(cardReply?.imageUrl, 'https://cards.example/luffy.jpg');
  const kartuReply = await manager.dispatch('kartu', {
    ...context,
    command: 'kartu',
    args: ['list'],
  }, services);
  assert.match(kartuReply?.menuText || '', /One Piece Card Game/);
  const tmdbReply = await manager.dispatch('tmdb', {
    ...context,
    command: 'tmdb',
    args: ['Oppenheimer'],
  }, services);
  assert.match(tmdbReply?.menuText || '', /Oppenheimer/);
  const filmReply = await manager.dispatch('film', {
    ...context,
    command: 'film',
    args: ['movie', '872585'],
  }, services);
  assert.match(filmReply?.menuText || '', /Christopher Nolan/);
  assert.equal(filmReply?.imageUrl, 'https://image.tmdb.org/t/p/w342/poster.jpg');
  const movieReply = await manager.dispatch('movie', {
    ...context,
    command: 'movie',
    args: ['tv', '1399'],
  }, services);
  assert.match(movieReply?.menuText || '', /Serial Example/);
  const seriesReply = await manager.dispatch('series', {
    ...context,
    command: 'series',
    args: ['person', '525'],
  }, services);
  assert.match(seriesReply?.menuText || '', /Aktor Example/);

  const privateReply = await manager.dispatch('mandi', { ...context, isGroup: false }, services);
  assert.ok(privateReply?.menuText);
  assert.deepEqual(privateReply?.mentions, []);

  const mentionedJid = '6281234567890@s.whatsapp.net';
  const mentionedReply = await manager.dispatch('mandi', {
    ...context,
    chatId: 'group@g.us',
    mentionedJids: [mentionedJid],
    quotedParticipant: '6289876543210@s.whatsapp.net',
  }, services);
  assert.match(mentionedReply?.menuText || '', /^@6281234567890 /);
  assert.deepEqual(mentionedReply?.mentions, [mentionedJid]);

  const quotedReply = await manager.dispatch('mandi', {
    ...context,
    chatId: 'another-chat@s.whatsapp.net',
    quotedParticipant: mentionedJid,
  }, services);
  assert.match(quotedReply?.menuText || '', /^@6281234567890 /);
  assert.deepEqual(quotedReply?.mentions, [mentionedJid]);
});
