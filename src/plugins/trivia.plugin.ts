import type { BotPlugin } from './plugin.types.js';

const triviaPlugin: BotPlugin = {
  name: 'trivia',
  commands: ['trivia'],
  guards: { cooldownMs: 2_000 },
  menuEntries: [{
    command: 'trivia',
    category: 'Game dan trivia',
    icon: '🧠',
    description: 'Mulai trivia; pemain memiliki waktu 3 menit untuk menjawab.',
    usage: '.trivia',
  }],
  async handle(context, services) {
    const result = await services.triviaVM.handleCommand({
      chatId: context.chatId,
      args: context.args,
    });
    return { isMenu: true, menuText: result.text, mentions: result.mentions };
  },
};

export default triviaPlugin;
