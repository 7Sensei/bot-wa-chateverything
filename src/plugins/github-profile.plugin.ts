import type { CommandPlugin } from './plugin.types.js';

const plugin: CommandPlugin = {
  name: 'github-profile',
  menu: {
    category: 'GitHub',
    summary: 'Tampilkan profil publik GitHub.',
  },
  commands: ['ghstalk', 'stalkgithub', 'githubstalk', 'cekgh'],
  async handle(context, services) {
    return {
      isMenu: true,
      menuText: await services.githubVM.getProfile(context.args[0] || ''),
    };
  },
};

export default plugin;
