import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'myanimelist',
  menu: [
    { commands: ['anime', 'mal'], category: 'MyAnimeList', summary: 'Cari anime.' },
    { commands: ['animeinfo', 'animedetail'], category: 'MyAnimeList', summary: 'Tampilkan detail anime berdasarkan ID.' },
    { commands: ['topanime'], category: 'MyAnimeList', summary: 'Tampilkan ranking anime.' },
    { commands: ['seasonal'], category: 'MyAnimeList', summary: 'Tampilkan anime berdasarkan musim dan tahun.' },
    { commands: ['manga'], category: 'MyAnimeList', summary: 'Cari manga.' },
    { commands: ['mangainfo', 'mangadetail'], category: 'MyAnimeList', summary: 'Tampilkan detail manga berdasarkan ID.' },
    { commands: ['topmanga'], category: 'MyAnimeList', summary: 'Tampilkan ranking manga.' },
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
