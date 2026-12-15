import type { ParsedCommand } from '../utils/message-extractor.js';
import type { GitHubProfileViewModel } from '../viewmodels/github-profile.vm.js';
import type { GroupViewModel } from '../viewmodels/group.vm.js';
import type { MyAnimeListViewModel } from '../viewmodels/myanimelist.vm.js';
import type { MandiViewModel } from '../viewmodels/mandi.vm.js';
import type { KursViewModel } from '../viewmodels/kurs.vm.js';
import type { CryptoViewModel } from '../viewmodels/crypto.vm.js';
import type { SteamViewModel } from '../viewmodels/steam.vm.js';
import type { TcgViewModel } from '../viewmodels/tcg.vm.js';
import type { TmdbViewModel } from '../viewmodels/tmdb.vm.js';
import type { IslamViewModel } from '../viewmodels/islam.vm.js';
import type { AutoSholatViewModel } from '../viewmodels/auto-sholat.vm.js';
import type { HolidayViewModel } from '../viewmodels/holiday.vm.js';
import type { BmkgViewModel } from '../viewmodels/bmkg.vm.js';
import type { PostalCodeViewModel } from '../viewmodels/postal-code.vm.js';
import type { WageViewModel } from '../viewmodels/wage.vm.js';
import type { FreeFireViewModel } from '../viewmodels/freefire.vm.js';
import type { StickerViewModel } from '../viewmodels/sticker.vm.js';
import type { CekGilaViewModel } from '../viewmodels/cek-gila.vm.js';
import type { FishingViewModel } from '../viewmodels/fishing.vm.js';
import type { AmongUsViewModel } from '../viewmodels/among-us.vm.js';
import type { PublicPriceViewModel } from '../viewmodels/public-price.vm.js';
import type { Connect4ViewModel } from '../viewmodels/connect4.vm.js';
import type { SuitViewModel } from '../viewmodels/suit.vm.js';
import type { AdventureViewModel } from '../viewmodels/adventure.vm.js';
import type { FunCheckViewModel } from '../viewmodels/fun-check.vm.js';
import type { ComedyViewModel } from '../viewmodels/comedy.vm.js';
import type { SusunKataViewModel } from '../viewmodels/susun-kata.vm.js';
import type { FootballViewModel } from '../viewmodels/football.vm.js';
import type { TriviaViewModel } from '../viewmodels/trivia.vm.js';
import type { TebakViewModel } from '../viewmodels/tebak.vm.js';
import type { WaifuViewModel } from '../viewmodels/waifu.vm.js';

export interface PluginServices {
  stickerVM: StickerViewModel;
  groupVM?: GroupViewModel;
  githubVM: GitHubProfileViewModel;
  myAnimeListVM: MyAnimeListViewModel;
  mandiVM: MandiViewModel;
  kursVM: KursViewModel;
  cryptoVM: CryptoViewModel;
  steamVM: SteamViewModel;
  tcgVM: TcgViewModel;
  tmdbVM: TmdbViewModel;
  islamVM: IslamViewModel;
  autoSholatVM: AutoSholatViewModel;
  holidayVM: HolidayViewModel;
  bmkgVM: BmkgViewModel;
  postalCodeVM: PostalCodeViewModel;
  wageVM: WageViewModel;
  freefireVM: FreeFireViewModel;
  cekGilaVM: CekGilaViewModel;
  fishingVM: FishingViewModel;
  amongUsVM: AmongUsViewModel;
  publicPriceVM: PublicPriceViewModel;
  connect4VM: Connect4ViewModel;
  suitVM: SuitViewModel;
  adventureVM: AdventureViewModel;
  funCheckVM: FunCheckViewModel;
  comedyVM: ComedyViewModel;
  susunKataVM: SusunKataViewModel;
  footballVM: FootballViewModel;
  tebakVM: TebakViewModel;
  triviaVM: TriviaViewModel;
  waifuVM: WaifuViewModel;
}

export interface PluginResponse {
  isMenu?: boolean;
  menuText?: string;
  image?: Buffer;
  imageUrl?: string;
  mentions?: string[];
}

export type MenuCategory = string;

export interface PluginMenuEntry {
  command: string;
  category: MenuCategory;
  description: string;
  icon?: string;
  usage?: string;
  aliases?: string[];
  groupOnly?: boolean;
}

export interface PluginContext extends ParsedCommand {
  isSenderAdmin?: boolean;
  isBotAdmin?: boolean;
  isOwner?: boolean;
}

export interface PluginGuardRule {
  groupOnly?: boolean;
  adminOnly?: boolean;
  ownerOnly?: boolean;
  botAdminRequired?: boolean;
  cooldownMs?: number;
}

export interface BotPlugin {
  name: string;
  commands: readonly string[];
  menuEntries?: PluginMenuEntry[];
  requiresGroupMetadata?: readonly string[];
  guards?: PluginGuardRule;
  commandGuards?: Record<string, PluginGuardRule>;
  handle(
    context: PluginContext,
    services: PluginServices
  ): Promise<PluginResponse | null> | PluginResponse | null;
}

export type CommandPlugin = BotPlugin;
