import { config } from '../config/index.js';
import { QuestionRepository } from '../models/question.repository.js';
import { TebakRepository } from '../models/tebak.repository.js';
import { GameRepository } from '../models/game.repository.js';
import { MandiRepository } from '../models/mandi.repository.js';
import {
  settingsRepository,
  type SettingsRepository,
} from '../models/settings.repository.js';
import { adventureStore, AdventureStore } from '../stores/adventure.store.js';
import { autoSholatStore, AutoSholatStore } from '../stores/auto-sholat.store.js';
import { createAudioStore, type AudioStore } from '../stores/audio.store.js';
import { fishingStore, FishingStore } from '../stores/fishing.store.js';
import { sessionStore } from '../stores/session.store.js';
import { createStickerStore, type StickerStore } from '../stores/sticker.store.js';
import { TebakStore } from '../stores/tebak.store.js';
import { BmkgService } from '../models/bmkg.service.js';
import { CryptoService } from '../models/crypto.service.js';
import { ExchangeRateService } from '../models/exchange-rate.service.js';
import { FootballService } from '../models/football.service.js';
import { HolidayService } from '../models/holiday.service.js';
import { IslamService } from '../models/islam.service.js';
import { PostalCodeService } from '../models/postal-code.service.js';
import { PublicPriceService } from '../models/public-price.service.js';
import { SteamService } from '../models/steam.service.js';
import { TcgService } from '../models/tcg.service.js';
import { TmdbService } from '../models/tmdb.service.js';
import { WageService } from '../models/wage.service.js';
import { WaifuService } from '../models/waifu.service.js';
import { HokHeroService } from '../models/hok-hero.service.js';
import { StickerPackService } from '../models/sticker-pack.service.js';
import { videoToSoundSticker } from '../models/sticker.service.js';
import { HttpJsonCache } from '../utils/http-cache.js';
import { mediaQueue } from '../utils/queue.js';
import { AmongUsViewModel } from '../viewmodels/among-us.vm.js';
import { AdventureViewModel } from '../viewmodels/adventure.vm.js';
import { AudioViewModel } from '../viewmodels/audio.vm.js';
import { AutoSholatViewModel } from '../viewmodels/auto-sholat.vm.js';
import { BmkgViewModel } from '../viewmodels/bmkg.vm.js';
import { CekGilaViewModel } from '../viewmodels/cek-gila.vm.js';
import { ComedyViewModel } from '../viewmodels/comedy.vm.js';
import { Connect4ViewModel } from '../viewmodels/connect4.vm.js';
import { CryptoViewModel } from '../viewmodels/crypto.vm.js';
import { FishingViewModel } from '../viewmodels/fishing.vm.js';
import { FootballViewModel } from '../viewmodels/football.vm.js';
import { FunCheckViewModel } from '../viewmodels/fun-check.vm.js';
import { GameViewModel } from '../viewmodels/game.vm.js';
import { GitHubProfileViewModel } from '../viewmodels/github-profile.vm.js';
import { GroupViewModel } from '../viewmodels/group.vm.js';
import { HolidayViewModel } from '../viewmodels/holiday.vm.js';
import { IslamViewModel } from '../viewmodels/islam.vm.js';
import { KursViewModel } from '../viewmodels/kurs.vm.js';
import { MandiViewModel } from '../viewmodels/mandi.vm.js';
import { MbgViewModel } from '../viewmodels/mbg.vm.js';
import { MyAnimeListViewModel } from '../viewmodels/myanimelist.vm.js';
import { PostalCodeViewModel } from '../viewmodels/postal-code.vm.js';
import { PublicPriceViewModel } from '../viewmodels/public-price.vm.js';
import { SettingsViewModel } from '../viewmodels/settings.vm.js';
import { StickerViewModel } from '../viewmodels/sticker.vm.js';
import { SteamViewModel } from '../viewmodels/steam.vm.js';
import { SusunKataViewModel } from '../viewmodels/susun-kata.vm.js';
import { SuitViewModel } from '../viewmodels/suit.vm.js';
import { TcgViewModel } from '../viewmodels/tcg.vm.js';
import { TebakViewModel } from '../viewmodels/tebak.vm.js';
import { TmdbViewModel } from '../viewmodels/tmdb.vm.js';
import { WageViewModel } from '../viewmodels/wage.vm.js';
import { WaifuViewModel } from '../viewmodels/waifu.vm.js';
import { TriviaViewModel } from '../viewmodels/trivia.vm.js';
import { commandPluginManager, PluginManager } from '../plugins/plugin-manager.js';
import { logger as defaultLogger } from '../utils/logger.js';
import { CommandRouter } from '../viewmodels/router.js';
import { WhatsAppView } from '../views/whatsapp.view.js';
import { PackCommand } from '../commands/pack.js';

export interface BotContainerStores {
  sessionStore: typeof sessionStore;
  stickerStore: StickerStore;
  audioStore: AudioStore;
  adventureStore: AdventureStore;
  autoSholatStore: AutoSholatStore;
  fishingStore: FishingStore;
  tebakStore: TebakStore;
}

export interface BotContainerRepositories {
  settingsRepository: SettingsRepository;
  questionRepository: QuestionRepository;
  tebakRepository: TebakRepository;
  gameRepository: GameRepository;
  mandiRepository: MandiRepository;
}

export interface BotContainerServices {
  footballService: FootballService;
  bmkgService: BmkgService;
  islamService: IslamService;
  publicPriceService: PublicPriceService;
  wageService: WageService;
  postalCodeService: PostalCodeService;
  holidayService: HolidayService;
  cryptoService: CryptoService;
  exchangeRateService: ExchangeRateService;
  steamService: SteamService;
  tcgService: TcgService;
  tmdbService: TmdbService;
  waifuService: WaifuService;
  hokHeroService: HokHeroService;
  stickerPackService: StickerPackService;
}

export interface BotContainerViewModels {
  adventureVM: AdventureViewModel;
  amongUsVM: AmongUsViewModel;
  audioVM: AudioViewModel;
  autoSholatVM: AutoSholatViewModel;
  bmkgVM: BmkgViewModel;
  cekGilaVM: CekGilaViewModel;
  comedyVM: ComedyViewModel;
  connect4VM: Connect4ViewModel;
  cryptoVM: CryptoViewModel;
  fishingVM: FishingViewModel;
  footballVM: FootballViewModel;
  funCheckVM: FunCheckViewModel;
  gameVM: GameViewModel;
  githubVM: GitHubProfileViewModel;
  groupVM: GroupViewModel;
  holidayVM: HolidayViewModel;
  islamVM: IslamViewModel;
  kursVM: KursViewModel;
  mandiVM: MandiViewModel;
  myAnimeListVM: MyAnimeListViewModel;
  postalCodeVM: PostalCodeViewModel;
  publicPriceVM: PublicPriceViewModel;
  settingsVM: SettingsViewModel;
  stickerVM: StickerViewModel;
  steamVM: SteamViewModel;
  susunKataVM: SusunKataViewModel;
  suitVM: SuitViewModel;
  tcgVM: TcgViewModel;
  tebakVM: TebakViewModel;
  tmdbVM: TmdbViewModel;
  wageVM: WageViewModel;
  triviaVM: TriviaViewModel;
  waifuVM: WaifuViewModel;
  mbgVM: MbgViewModel;
}

export interface BotContainerCallbacks {
  sendGroupMessage: (groupJid: string, text: string, mentions?: string[]) => Promise<void>;
  sendDirectMessage: (userJid: string, text: string) => Promise<boolean>;
  sendImage: (
    chatJid: string,
    image: Buffer,
    caption: string,
    mentions?: string[]
  ) => Promise<void>;
  sendMenu: (
    chatId: string,
    text: string,
    messageId?: string,
    mentions?: string[]
  ) => Promise<void>;
}

export interface BotContainerOptions {
  logger?: typeof defaultLogger;
  ownerJids?: string[];
  myAnimeListClientId?: string;
  pluginManager?: PluginManager;
  whatsAppView?: WhatsAppView;
  httpCache?: HttpJsonCache;
  stores?: Partial<BotContainerStores>;
  repositories?: Partial<BotContainerRepositories>;
  services?: Partial<BotContainerServices>;
  viewModels?: Partial<BotContainerViewModels>;
  callbacks?: Partial<BotContainerCallbacks>;
}

export interface BotContainer {
  stores: BotContainerStores;
  repositories: BotContainerRepositories;
  services: BotContainerServices;
  viewModels: BotContainerViewModels;
  callbacks: BotContainerCallbacks;
  pluginManager: PluginManager;
  router: CommandRouter;
  whatsAppView: WhatsAppView;
  dispose(): void;
}

let sharedTebakRepository: TebakRepository | null = null;
let sharedHttpCache: HttpJsonCache | null = null;
let sharedServices: BotContainerServices | null = null;

function getSharedTebakRepository(): TebakRepository {
  return (sharedTebakRepository ??= new TebakRepository());
}

function getSharedHttpCache(): HttpJsonCache {
  return (sharedHttpCache ??= new HttpJsonCache());
}

function createDefaultServices(httpCache: HttpJsonCache): BotContainerServices {
  return {
    footballService: new FootballService({ httpCache }),
    bmkgService: new BmkgService({ httpCache }),
    islamService: new IslamService({ httpCache }),
    publicPriceService: new PublicPriceService({ httpCache }),
    wageService: new WageService({ httpCache }),
    postalCodeService: new PostalCodeService({ httpCache }),
    holidayService: new HolidayService({ httpCache }),
    cryptoService: new CryptoService({ httpCache }),
    exchangeRateService: new ExchangeRateService({ httpCache }),
    steamService: new SteamService({ httpCache }),
    tcgService: new TcgService({ httpCache }),
    tmdbService: new TmdbService({ httpCache }),
    waifuService: new WaifuService({ httpCache }),
    hokHeroService: new HokHeroService({ config }),
    stickerPackService: new StickerPackService({
      supabaseUrl: config.supabaseUrl,
      serviceRoleKey: config.supabaseServiceRoleKey,
    }),
  };
}

function getDefaultServices(httpCache?: HttpJsonCache): BotContainerServices {
  if (httpCache) return createDefaultServices(httpCache);
  return (sharedServices ??= createDefaultServices(getSharedHttpCache()));
}

export function createBotContainer(options: BotContainerOptions = {}): BotContainer {
  const log = options.logger ?? defaultLogger;
  const stores: BotContainerStores = {
    sessionStore: options.stores?.sessionStore ?? sessionStore,
    stickerStore: options.stores?.stickerStore ?? createStickerStore(),
    audioStore: options.stores?.audioStore ?? createAudioStore(),
    adventureStore: options.stores?.adventureStore ?? adventureStore,
    autoSholatStore: options.stores?.autoSholatStore ?? autoSholatStore,
    fishingStore: options.stores?.fishingStore ?? fishingStore,
    tebakStore: options.stores?.tebakStore ?? new TebakStore(),
  };
  const repositories: BotContainerRepositories = {
    settingsRepository: options.repositories?.settingsRepository ?? settingsRepository,
    questionRepository: options.repositories?.questionRepository ?? new QuestionRepository(),
    tebakRepository: options.repositories?.tebakRepository ?? getSharedTebakRepository(),
    gameRepository: options.repositories?.gameRepository ?? new GameRepository(),
    mandiRepository: options.repositories?.mandiRepository ?? new MandiRepository(),
  };
  const defaultServices = getDefaultServices(options.httpCache);
  const services: BotContainerServices = {
    footballService: options.services?.footballService ?? defaultServices.footballService,
    bmkgService: options.services?.bmkgService ?? defaultServices.bmkgService,
    islamService: options.services?.islamService ?? defaultServices.islamService,
    publicPriceService: options.services?.publicPriceService ?? defaultServices.publicPriceService,
    wageService: options.services?.wageService ?? defaultServices.wageService,
    postalCodeService: options.services?.postalCodeService ?? defaultServices.postalCodeService,
    holidayService: options.services?.holidayService ?? defaultServices.holidayService,
    cryptoService: options.services?.cryptoService ?? defaultServices.cryptoService,
    exchangeRateService: options.services?.exchangeRateService ?? defaultServices.exchangeRateService,
    steamService: options.services?.steamService ?? defaultServices.steamService,
    tcgService: options.services?.tcgService ?? defaultServices.tcgService,
    tmdbService: options.services?.tmdbService ?? defaultServices.tmdbService,
    waifuService: options.services?.waifuService ?? defaultServices.waifuService,
    hokHeroService: options.services?.hokHeroService ?? defaultServices.hokHeroService,
    stickerPackService: options.services?.stickerPackService ?? defaultServices.stickerPackService,
  };

  const getViewModel = <K extends keyof BotContainerViewModels>(
    key: K,
    factory: () => BotContainerViewModels[K]
  ): BotContainerViewModels[K] => options.viewModels?.[key] ?? factory();

  const autoSholatVM = getViewModel('autoSholatVM', () =>
    new AutoSholatViewModel(services.islamService, stores.autoSholatStore, log));

  const whatsAppView = options.whatsAppView ?? new WhatsAppView(
    stores.stickerStore,
    stores.audioStore,
    log,
    autoSholatVM
  );
  const callbacks: BotContainerCallbacks = {
    sendGroupMessage: options.callbacks?.sendGroupMessage ??
      ((groupJid, text, mentions) => whatsAppView.sendGroupMessage(groupJid, text, mentions)),
    sendDirectMessage: options.callbacks?.sendDirectMessage ??
      ((userJid, text) => whatsAppView.sendDirectMessage(userJid, text)),
    sendImage: options.callbacks?.sendImage ??
      ((chatJid, image, caption, mentions) =>
        whatsAppView.sendImage(chatJid, image, caption, undefined, mentions)),
    sendMenu: options.callbacks?.sendMenu ??
      ((chatId, text, messageId, mentions) =>
        whatsAppView.sendMenu(chatId, text, messageId, mentions)),
  };
  const packCommand = new PackCommand(
    services.stickerPackService,
    (chatId, text, messageId) => whatsAppView.sendMenu(chatId, text, messageId),
    (chatId, content) => whatsAppView.sendPackMessage(chatId, content),
    (chatId, input) => whatsAppView.sendPackSoundSticker(chatId, input),
    undefined,
    undefined,
    undefined,
    (input) => mediaQueue.enqueue(() => videoToSoundSticker(input))
  );
  const viewModels: BotContainerViewModels = {
    adventureVM: getViewModel('adventureVM', () =>
      new AdventureViewModel(stores.adventureStore)),
    amongUsVM: getViewModel('amongUsVM', () => new AmongUsViewModel(
      Math.random,
      (groupJid, text, mentions) => callbacks.sendGroupMessage(groupJid, text, mentions),
      (userJid, text) => callbacks.sendDirectMessage(userJid, text)
    )),
    audioVM: getViewModel('audioVM', () =>
      new AudioViewModel(stores.audioStore, log)),
    autoSholatVM,
    bmkgVM: getViewModel('bmkgVM', () =>
      new BmkgViewModel(services.bmkgService)),
    cekGilaVM: getViewModel('cekGilaVM', () =>
      new CekGilaViewModel()),
    comedyVM: getViewModel('comedyVM', () =>
      new ComedyViewModel(Math.random)),
    connect4VM: getViewModel('connect4VM', () => new Connect4ViewModel(
      (groupJid, text, mentions) => callbacks.sendGroupMessage(groupJid, text, mentions)
    )),
    cryptoVM: getViewModel('cryptoVM', () =>
      new CryptoViewModel(services.cryptoService)),
    fishingVM: getViewModel('fishingVM', () =>
      new FishingViewModel(stores.fishingStore)),
    footballVM: getViewModel('footballVM', () =>
      new FootballViewModel(services.footballService)),
    funCheckVM: getViewModel('funCheckVM', () =>
      new FunCheckViewModel(Math.random)),
    gameVM: getViewModel('gameVM', () =>
      new GameViewModel(repositories.gameRepository)),
    githubVM: getViewModel('githubVM', () =>
      new GitHubProfileViewModel()),
    groupVM: getViewModel('groupVM', () =>
      new GroupViewModel(whatsAppView)),
    holidayVM: getViewModel('holidayVM', () =>
      new HolidayViewModel(services.holidayService)),
    islamVM: getViewModel('islamVM', () =>
      new IslamViewModel(services.islamService)),
    kursVM: getViewModel('kursVM', () =>
      new KursViewModel(services.exchangeRateService)),
    mandiVM: getViewModel('mandiVM', () =>
      new MandiViewModel(repositories.mandiRepository)),
    myAnimeListVM: getViewModel('myAnimeListVM', () =>
      new MyAnimeListViewModel(options.myAnimeListClientId ?? config.malClientId)),
    postalCodeVM: getViewModel('postalCodeVM', () =>
      new PostalCodeViewModel(services.postalCodeService)),
    publicPriceVM: getViewModel('publicPriceVM', () =>
      new PublicPriceViewModel(services.publicPriceService)),
    settingsVM: getViewModel('settingsVM', () =>
      new SettingsViewModel(
        repositories.settingsRepository,
        options.ownerJids ?? config.botOwnerJids
      )),
    stickerVM: getViewModel('stickerVM', () =>
      new StickerViewModel(stores.stickerStore, log)),
    steamVM: getViewModel('steamVM', () =>
      new SteamViewModel(services.steamService)),
    susunKataVM: getViewModel('susunKataVM', () => new SusunKataViewModel(
      Math.random,
      (groupJid, text, mentions) => callbacks.sendGroupMessage(groupJid, text, mentions)
    )),
    suitVM: getViewModel('suitVM', () => new SuitViewModel(
      (groupJid, text, mentions) => callbacks.sendGroupMessage(groupJid, text, mentions),
      (userJid, text) => callbacks.sendDirectMessage(userJid, text)
    )),
    tcgVM: getViewModel('tcgVM', () =>
      new TcgViewModel(services.tcgService)),
    tebakVM: getViewModel('tebakVM', () =>
      new TebakViewModel(
        repositories.tebakRepository,
        repositories.questionRepository,
        config.tebakAnswerWindowSec * 1000,
        log,
        stores.tebakStore,
        (groupJid, text, mentions) =>
          callbacks.sendGroupMessage(groupJid, text, mentions),
        undefined,
        (chatJid, image, caption, mentions) =>
          callbacks.sendImage(chatJid, image, caption, mentions)
      )),
    tmdbVM: getViewModel('tmdbVM', () =>
      new TmdbViewModel(services.tmdbService, services.exchangeRateService)),
    wageVM: getViewModel('wageVM', () =>
      new WageViewModel(services.wageService)),
    triviaVM: getViewModel('triviaVM', () =>
      new TriviaViewModel(
        repositories.questionRepository,
        (chatJid, text, mentions) => callbacks.sendMenu(chatJid, text, undefined, mentions),
        config.triviaTimeoutSec * 1000,
        Date.now,
        log
      )),
    waifuVM: getViewModel('waifuVM', () =>
      new WaifuViewModel(services.waifuService)),
    mbgVM: getViewModel('mbgVM', () =>
      new MbgViewModel(services.hokHeroService, Math.random)),
  };

  const pluginManager = options.pluginManager ?? commandPluginManager;
  const router = new CommandRouter(
    viewModels.stickerVM,
    viewModels.audioVM,
    log,
    viewModels.tebakVM,
    viewModels.gameVM,
    viewModels.settingsVM,
    viewModels.groupVM,
    viewModels.amongUsVM,
    viewModels.connect4VM,
    viewModels.suitVM,
    viewModels.susunKataVM,
    viewModels.comedyVM,
    viewModels.githubVM,
    pluginManager,
    viewModels.myAnimeListVM,
    viewModels.mandiVM,
    viewModels.kursVM,
    viewModels.cryptoVM,
    viewModels.steamVM,
    viewModels.tcgVM,
    viewModels.tmdbVM,
    viewModels.islamVM,
    viewModels.autoSholatVM,
    viewModels.holidayVM,
    viewModels.bmkgVM,
    viewModels.postalCodeVM,
    viewModels.wageVM,
    viewModels.cekGilaVM,
    viewModels.fishingVM,
    viewModels.publicPriceVM,
    viewModels.adventureVM,
    viewModels.funCheckVM,
    viewModels.footballVM,
    viewModels.triviaVM,
    viewModels.waifuVM,
    viewModels.mbgVM,
    packCommand
  );

  let disposed = false;
  return {
    stores,
    repositories,
    services,
    viewModels,
    callbacks,
    pluginManager,
    router,
    whatsAppView,
    dispose() {
      if (disposed) return;
      disposed = true;
      viewModels.amongUsVM.dispose();
      viewModels.connect4VM.dispose();
      viewModels.suitVM.dispose();
      viewModels.susunKataVM.dispose();
      viewModels.tebakVM.dispose();
      viewModels.triviaVM.dispose();
      repositories.gameRepository.dispose();
      repositories.questionRepository.dispose();
      whatsAppView.dispose();
    },
  };
}
