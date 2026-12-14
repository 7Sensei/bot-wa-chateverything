import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'myanimelist',
  guards: { cooldownMs: 3000 },
  menuEntries: [
    { command: 'anime', aliases: ['mal'], category: 'MyAnimeList', icon: '🎌', description: 'Cari anime.' },
    { command: 'animeinfo', aliases: ['animedetail'], category: 'MyAnimeList', icon: '🎌', description: 'Tampilkan detail anime berdasarkan ID.' },
    { command: 'topanime', category: 'MyAnimeList', icon: '🎌', description: 'Tampilkan ranking anime.' },
    { command: 'seasonal', category: 'MyAnimeList', icon: '🎌', description: 'Tampilkan anime berdasarkan musim dan tahun.' },
    { command: 'manga', category: 'MyAnimeList', icon: '🎌', description: 'Cari manga.' },
    { command: 'mangainfo', aliases: ['mangadetail'], category: 'MyAnimeList', icon: '🎌', description: 'Tampilkan detail manga berdasarkan ID.' },
    { command: 'topmanga', category: 'MyAnimeList', icon: '🎌', description: 'Tampilkan ranking manga.' },
  ],
  commands: [
    'anime',
    'mal',
    'animeinfo',
    'animedetail',
    'topanime',
    'seasonal',
    'manga',
    'mangainfo',
    'mangadetail',
    'topmanga',
  ],
  async handle(context, services) {
    const args = context.args.join(' ');
    let menuText: string;
    switch (context.command) {
      case 'animeinfo':
      case 'animedetail':
        menuText = await services.myAnimeListVM.getAnimeDetails(args);
        break;
      case 'topanime':
        menuText = await services.myAnimeListVM.getAnimeRanking(args);
        break;
      case 'seasonal':
        menuText = await services.myAnimeListVM.getSeasonalAnime(args);
        break;
      case 'manga':
        menuText = await services.myAnimeListVM.searchManga(args);
        break;
      case 'mangainfo':
      case 'mangadetail':
        menuText = await services.myAnimeListVM.getMangaDetails(args);
        break;
      case 'topmanga':
        menuText = await services.myAnimeListVM.getMangaRanking(args);
        break;
      default:
        menuText = await services.myAnimeListVM.searchAnime(args);
        break;
    }

    return {
      isMenu: true,
      menuText,
    };
  },
};

export default plugin;
