import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'sticker-metadata',
  menuEntries: [{
    command: 'exif',
    category: 'Stiker dan media',
    icon: '🏷️',
    description: 'Tampilkan pack dan pembuat stiker.',
  }],
  commands: ['exif'],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.stickerVM.handleStickerExif(context),
    };
  },
};

export default plugin;
