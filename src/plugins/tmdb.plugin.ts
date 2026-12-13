import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'tmdb',
  menu: {
    category: 'Film & Serial (TMDB)',
    summary: 'Cari film, serial, aktor, trending, dan rekomendasi (.tmdb Oppenheimer, .tmdb movie 872585, .tmdb trending, .tmdb bioskop).',
  },
  commands: ['tmdb', 'film', 'movie', 'series'],
  async handle(context, services) {
    const result = await services.tmdbVM.handleCommandResult(context.args);
    return {
      isMenu: true,
      menuText: result.text,
      ...(result.imageUrl ? { imageUrl: result.imageUrl } : {}),
    };
  },
};

export default plugin;
