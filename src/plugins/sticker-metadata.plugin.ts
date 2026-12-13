import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'sticker-metadata',
  menu: {
    category: 'Stiker dan media',
    summary: 'Tampilkan pack dan pembuat stiker.',
  },
  commands: ['exif'],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.stickerVM.handleStickerExif(context),
    };
  },
};

export default plugin;
