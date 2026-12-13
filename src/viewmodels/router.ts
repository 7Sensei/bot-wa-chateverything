import { config } from '../config/index.js';
import { sessionStore } from '../stores/session.store.js';
import { mediaQueue } from '../utils/queue.js';
import { stickerViewModel, StickerViewModel } from './sticker.vm.js';
import { audioViewModel, AudioViewModel } from './audio.vm.js';
import { IvanViewModel } from './ivan.vm.js';
import { TebakViewModel } from './tebak.vm.js';
import { logger as defaultLogger } from '../utils/logger.js';
import type { ParsedCommand } from '../utils/message-extractor.js';
import { GameViewModel } from './game.vm.js';
import { SettingsViewModel } from './settings.vm.js';
import { GroupViewModel } from './group.vm.js';
import { GitHubProfileViewModel } from './github-profile.vm.js';
import { myAnimeListViewModel, MyAnimeListViewModel } from './myanimelist.vm.js';
import { MandiViewModel } from './mandi.vm.js';
import { kursViewModel, KursViewModel } from './kurs.vm.js';
import { cryptoViewModel, CryptoViewModel } from './crypto.vm.js';
import { steamViewModel, SteamViewModel } from './steam.vm.js';
import { tcgViewModel, TcgViewModel } from './tcg.vm.js';
import { tmdbViewModel, TmdbViewModel } from './tmdb.vm.js';
import { islamViewModel, IslamViewModel } from './islam.vm.js';
import { autoSholatViewModel, AutoSholatViewModel } from './auto-sholat.vm.js';
import { holidayViewModel, HolidayViewModel } from './holiday.vm.js';
import { bmkgViewModel, BmkgViewModel } from './bmkg.vm.js';
import { postalCodeViewModel, PostalCodeViewModel } from './postal-code.vm.js';
import { wageViewModel, WageViewModel } from './wage.vm.js';
import { freeFireViewModel, FreeFireViewModel } from './freefire.vm.js';
import { cekGilaViewModel, CekGilaViewModel } from './cek-gila.vm.js';
import { fishingViewModel, FishingViewModel } from './fishing.vm.js';
import { amongUsViewModel, AmongUsViewModel } from './among-us.vm.js';
import { publicPriceViewModel, PublicPriceViewModel } from './public-price.vm.js';
import { citizenRefViewModel, CitizenRefViewModel } from './citizen-ref.vm.js';
import { connect4ViewModel, Connect4ViewModel } from './connect4.vm.js';
import { suitViewModel, SuitViewModel } from './suit.vm.js';
import { adventureViewModel, AdventureViewModel } from './adventure.vm.js';
import { funCheckViewModel, FunCheckViewModel } from './fun-check.vm.js';
import { comedyViewModel, ComedyViewModel } from './comedy.vm.js';
import { SusunKataViewModel } from './susun-kata.vm.js';
import { commandPluginManager, PluginManager } from '../plugins/plugin-manager.js';
import { buildMenuMessages } from './menu.catalog.js';
import { CommandRegistry } from '../core/command-registry.js';
import type { PluginServices } from '../plugins/plugin.types.js';
import { footballViewModel, FootballViewModel } from './football.vm.js';

export interface RouteResult {
  handled: boolean;
  isMenu?: boolean;
  menuText?: string;
  menuMessages?: string[];
  image?: Buffer;
  imageUrl?: string;
  mentions?: string[];
}

export class CommandRouter {
  private readonly commandRegistry = new CommandRegistry<ParsedCommand, RouteResult>();

  constructor(
    private readonly stickerVM: StickerViewModel = stickerViewModel,
    private readonly audioVM: AudioViewModel = audioViewModel,
    private readonly log = defaultLogger,
    private readonly ivanVM: IvanViewModel = new IvanViewModel(),
    private readonly tebakVM: TebakViewModel = new TebakViewModel(),
    private readonly gameVM: GameViewModel = new GameViewModel(),
    private readonly settingsVM?: SettingsViewModel,
    private readonly groupVM?: GroupViewModel,
    private readonly amongUsVM: AmongUsViewModel = amongUsViewModel,
    private readonly connect4VM: Connect4ViewModel = connect4ViewModel,
    private readonly suitVM: SuitViewModel = suitViewModel,
    private readonly susunKataVM: SusunKataViewModel = new SusunKataViewModel(),
    private readonly comedyVM: ComedyViewModel = comedyViewModel,
    private readonly githubVM: GitHubProfileViewModel = new GitHubProfileViewModel(),
    private readonly pluginManager: PluginManager = commandPluginManager,
    private readonly myAnimeListVM: MyAnimeListViewModel = myAnimeListViewModel,
    private readonly mandiVM: MandiViewModel = new MandiViewModel(),
    private readonly kursVM: KursViewModel = kursViewModel,
    private readonly cryptoVM: CryptoViewModel = cryptoViewModel,
    private readonly steamVM: SteamViewModel = steamViewModel,
    private readonly tcgVM: TcgViewModel = tcgViewModel,
    private readonly tmdbVM: TmdbViewModel = tmdbViewModel,
    private readonly islamVM: IslamViewModel = islamViewModel,
    private readonly autoSholatVM: AutoSholatViewModel = autoSholatViewModel,
    private readonly holidayVM: HolidayViewModel = holidayViewModel,
    private readonly bmkgVM: BmkgViewModel = bmkgViewModel,
    private readonly postalCodeVM: PostalCodeViewModel = postalCodeViewModel,
    private readonly wageVM: WageViewModel = wageViewModel,
    private readonly freefireVM: FreeFireViewModel = freeFireViewModel,
    private readonly cekGilaVM: CekGilaViewModel = cekGilaViewModel,
    private readonly fishingVM: FishingViewModel = fishingViewModel,
    private readonly publicPriceVM: PublicPriceViewModel = publicPriceViewModel,
    private readonly citizenRefVM: CitizenRefViewModel = citizenRefViewModel,
    private readonly adventureVM: AdventureViewModel = adventureViewModel,
    private readonly funCheckVM: FunCheckViewModel = funCheckViewModel,
    private readonly footballVM: FootballViewModel = footballViewModel
  ) {
    this.registerCoreCommands();
  }

  private pluginServices(): PluginServices {
    return {
      stickerVM: this.stickerVM,
      groupVM: this.groupVM,
      githubVM: this.githubVM,
      myAnimeListVM: this.myAnimeListVM,
      mandiVM: this.mandiVM,
      kursVM: this.kursVM,
      cryptoVM: this.cryptoVM,
      steamVM: this.steamVM,
      tcgVM: this.tcgVM,
      tmdbVM: this.tmdbVM,
      islamVM: this.islamVM,
      autoSholatVM: this.autoSholatVM,
      holidayVM: this.holidayVM,
      bmkgVM: this.bmkgVM,
      postalCodeVM: this.postalCodeVM,
      wageVM: this.wageVM,
      freefireVM: this.freefireVM,
      cekGilaVM: this.cekGilaVM,
      fishingVM: this.fishingVM,
      amongUsVM: this.amongUsVM,
      publicPriceVM: this.publicPriceVM,
      citizenRefVM: this.citizenRefVM,
      connect4VM: this.connect4VM,
      suitVM: this.suitVM,
      adventureVM: this.adventureVM,
      funCheckVM: this.funCheckVM,
      comedyVM: this.comedyVM,
      susunKataVM: this.susunKataVM,
      footballVM: this.footballVM,
    };
  }
  /**
   * Menghasilkan teks informasi kesehatan bot Termux (uptime, RAM, antrean, sesi aktif)
   */
  getStatusText(): string {
    const uptimeSec = Math.floor(process.uptime());
    const hrs = Math.floor(uptimeSec / 3600);
    const mins = Math.floor((uptimeSec % 3600) / 60);
    const secs = uptimeSec % 60;

    const mem = process.memoryUsage();
    const rssMB = (mem.rss / 1024 / 1024).toFixed(1);
    const heapMB = (mem.heapUsed / 1024 / 1024).toFixed(1);

    const sessions = Object.values(sessionStore.getState().sessions);
    const connectedCount = sessions.filter((s) => s.status === 'connected').length;

    return (
      `📊 *STATUS BOT TERMUX*\n\n` +
      `• *Uptime:* ${hrs}j ${mins}m ${secs}d\n` +
      `• *RAM (RSS / Heap):* ${rssMB} MB / ${heapMB} MB\n` +
      `• *Antrean FFmpeg:* ${mediaQueue.running ? 'sedang memproses' : 'kosong'} (${mediaQueue.pendingCount} menunggu)\n` +
      `• *Sesi aktif:* ${connectedCount} / ${sessions.length} tersimpan`
    );
  }

  private registerCoreCommands(): void {
    const register = (commands: readonly string[], handler: (context: ParsedCommand, command: string) => Promise<RouteResult> | RouteResult) => {
      this.commandRegistry.register(commands, handler);
    };
    const reply = (menuText: string, mentions?: string[]): RouteResult => ({
      handled: true,
      isMenu: true,
      menuText,
      ...(mentions?.length ? { mentions } : {}),
    });

    register(['s', 'stiker', 'sticker'], async (context) => {
      await this.stickerVM.handleSticker(context, false);
      return { handled: true };
    });
    register(['scrop', 'stikercrop'], async (context) => {
      await this.stickerVM.handleSticker(context, true);
      return { handled: true };
    });
    register(['toimg', 'img'], async (context) => {
      await this.stickerVM.handleStickerToImage(context);
      return { handled: true };
    });
    register(['som', 'ss', 'soundsticker'], async (context) => {
      await this.stickerVM.handleSoundSticker(context);
      return { handled: true };
    });
    register(['audio', 'mp3', 'potong', 'trim'], async (context) => {
      await this.audioVM.handleAudio(context, false);
      return { handled: true };
    });
    register(['vn', 'voicenote', 'ptt'], async (context) => {
      await this.audioVM.handleAudio(context, true);
      return { handled: true };
    });
    register(['menu', 'help', 'bantuan'], async (context) => {
      const prefix = config.prefix;
      if (context.args.length > 1) {
        return reply(`Gunakan ${prefix}menu, ${prefix}menu all, atau ${prefix}menu alldetail.`);
      }
      const result = buildMenuMessages(
        context.args[0]?.toLowerCase(),
        prefix,
        await this.pluginManager.getCommands(),
        await this.pluginManager.getMenuEntries()
      );
      if (!result) return reply(`Gunakan ${prefix}menu, ${prefix}menu all, atau ${prefix}menu alldetail.`);
      return {
        handled: true,
        isMenu: true,
        ...(result.messages.length === 1
          ? { menuText: result.messages[0] }
          : { menuMessages: result.messages }),
      };
    });
    register(['id'], (context) => reply(
      `🆔 *ID chat ini:*\n\`${context.chatId}\`\n\n_Salin ID di atas lalu tambahkan ke variabel ALLOWED_CHATS di file .env._`
    ));
    register(['ivan', 'trivia'], (context, command) => {
      const result = this.ivanVM.ask({
        chatId: context.chatId,
        quotedParticipant: context.quotedParticipant,
      });
      if (command === 'trivia') {
        return reply(result?.text || 'Trivia masih dalam masa jeda. Coba beberapa saat lagi.', result?.mentions);
      }
      if (!result) return { handled: true };
      return reply(result.text, result.mentions);
    });
    register(['jawab'], (context) => reply(this.ivanVM.requestGiveUp({
      chatId: context.chatId,
      senderJid: context.senderId,
    }).text));
    register(['status', 'ping'], () => reply(this.getStatusText()));
    register(['tebak'], async (context) => {
      const levelArg = context.args.length ? context.args.join(' ').trim() : undefined;
      const result = await this.tebakVM.ask({ chatId: context.chatId, levelArg });
      if (!result) return { handled: true };
      if ('image' in result) return { handled: true, image: result.image, menuText: result.caption };
      return reply(result.text);
    });
    register(['petunjuk'], (context) => reply(this.tebakVM.hint({ chatId: context.chatId }).text));
    register(['ttt', 'tictactoe'], (context) => reply(this.gameVM.tictactoe({
      chatId: context.chatId,
      senderJid: context.senderId,
    }).text));
    register(['hangman'], (context) => reply(this.gameVM.hangman({ chatId: context.chatId }).text));
    register(['guess', 'tebak-huruf'], (context) => {
      const result = this.gameVM.guessHangman({ chatId: context.chatId, letter: context.args[0] || '' });
      return reply(result?.text || 'Belum ada game Hangman aktif. Ketik .hangman untuk memulai.');
    });
    register(['bomb', 'bom'], (context) => reply(this.gameVM.bomb({
      chatId: context.chatId,
      senderJid: context.senderId,
    }).text));
    register(['answer', 'jawaban'], (context) => {
      const text = context.args.join(' ').trim();
      if (!text) return reply('Gunakan .answer <jawaban>.');
      const result = this.ivanVM.judge({ chatId: context.chatId, senderJid: context.senderId, text });
      return reply(result?.text || 'Jawaban tidak aktif atau format tidak dikenali.', result?.mentions);
    });
    register(['ban', 'unban'], async (context, command) => {
      if (!this.settingsVM) throw new Error('Settings persisten belum diinisialisasi.');
      const target = context.quotedParticipant || context.mentionedJids?.[0] || context.args[0] || '';
      const text = await this.settingsVM.banUser(context.senderId, target, command === 'ban', context.alternateSenderId);
      return reply(text, target.includes('@') ? [target] : undefined);
    });
    register(['mod'], async (context) => {
      if (!this.settingsVM) throw new Error('Settings persisten belum diinisialisasi.');
      const action = context.args[0]?.toLowerCase();
      const target = context.quotedParticipant || context.mentionedJids?.[0] || context.args[1] || '';
      if (action !== 'add' && action !== 'remove') return reply('Gunakan .mod add @pengguna atau .mod remove @pengguna.');
      const text = await this.settingsVM.setModerator(context.senderId, target, action === 'add', context.alternateSenderId);
      return reply(text, target.includes('@') ? [target] : undefined);
    });
    register(['mode'], async (context) => {
      if (!this.settingsVM) throw new Error('Settings persisten belum diinisialisasi.');
      return reply(await this.settingsVM.setMode(context.senderId, context.args[0] || '', context.alternateSenderId));
    });
    register(['welcome'], async (context) => {
      if (!this.settingsVM) throw new Error('Settings persisten belum diinisialisasi.');
      const action = context.args[0]?.toLowerCase();
      if (action !== 'on' && action !== 'off') return reply('Gunakan .welcome on atau .welcome off.');
      return reply(await this.settingsVM.setWelcome(
        context.senderId,
        context.chatId,
        context.isGroup === true,
        context.isGroupAdmin === true,
        action === 'on',
        context.alternateSenderId
      ));
    });
  }

  /**
   * Mem-parsing teks pesan dan meneruskan perintah ke ViewModel terkait
   */
  async route(context: ParsedCommand): Promise<RouteResult> {
    const { rawText } = context;
    const prefix = config.prefix;

    // Jika pesan tidak diawali dengan prefix, abaikan
    if (!rawText.startsWith(prefix)) {
      if (context.isGroup) {
        if (this.amongUsVM.hasOpenLobby(context.chatId)) {
          const joinResult = await this.amongUsVM.handleNonPrefixJoin({
            chatId: context.chatId,
            command: rawText.trim(),
            args: [],
            senderId: context.senderId,
            senderJid: context.senderJid,
            participantJid: context.participantJid,
            dmJid: context.dmJid,
            senderName: context.senderName,
            isGroup: context.isGroup,
          });
          if (joinResult) {
            return {
              handled: true,
              isMenu: true,
              menuText: joinResult.text,
              mentions: joinResult.mentions,
            };
          }
        }
        const move = rawText.trim();
        if (/^[1-7]$/.test(move) &&
          this.connect4VM.hasActiveTurn(context.chatId, context.senderId)) {
          const result = await this.connect4VM.handleCommand({
            ...context,
            command: 'c4',
            args: [move],
          });
          return {
            handled: true,
            isMenu: true,
            menuText: result.text,
            mentions: result.mentions,
          };
        }
        if (this.susunKataVM.hasActiveRound(context.chatId)) {
          const result = this.susunKataVM.handleNonPrefixAnswer(
            context,
            rawText.trim()
          );
          if (result) {
            return {
              handled: true,
              isMenu: true,
              menuText: result.text,
              mentions: result.mentions,
            };
          }
        }
      } else {
        const candidateJids = [
          context.senderId,
          context.senderJid,
          context.participantJid,
          context.dmJid,
        ].filter((jid): jid is string => Boolean(jid));
        if (candidateJids.some((jid) => this.suitVM.hasPendingPlayer(jid))) {
          const result = await this.suitVM.handlePrivateMessage({
            ...context,
            command: rawText.trim(),
          });
          if (result) {
            return result.groupSent
              ? { handled: true }
              : { handled: true, isMenu: true, menuText: result.text };
          }
        }
      }
      return { handled: false };
    }

    // Ambil string perintah tanpa prefix
    const parts = rawText.slice(prefix.length).trim().split(/\s+/);
    const command = parts[0]?.toLowerCase();
    const args = parts.slice(1);

    context.command = command;
    context.args = args;

    this.log.info({ command, chatId: context.chatId }, 'Perintah diterima');

    try {
      const handler = this.commandRegistry.get(command);
      if (handler && command) return await handler(context, command);
      if (!command) return { handled: false };

      const pluginResponse = await this.pluginManager.dispatch(
        command,
        context,
        this.pluginServices()
      );
      return pluginResponse ? { handled: true, ...pluginResponse } : { handled: false };
    } catch (error) {
      this.log.error({ err: error, command }, 'Error saat mengeksekusi routing perintah');
      return {
        handled: true,
        isMenu: true,
        menuText: '❌ Perintah gagal diproses. Periksa log bot, lalu coba lagi.',
      };
    }
  }
}

export const commandRouter = new CommandRouter();
