import { IvanViewModel } from '../viewmodels/ivan.vm.js';
import { GameViewModel } from '../viewmodels/game.vm.js';
import { SettingsViewModel } from '../viewmodels/settings.vm.js';
import type { WhatsAppView, WASocket } from './whatsapp.view.js';
import { logger as defaultLogger } from '../utils/logger.js';
import { createBotContainer } from '../core/container.js';
import type { CommandRouter } from '../viewmodels/router.js';

export interface SessionRuntime {
  sessionId: string;
  router: CommandRouter;
  ivanVM: IvanViewModel;
  gameVM: GameViewModel;
  settingsVM: SettingsViewModel;
  whatsAppView: WhatsAppView;
  bindSocket: (sock: WASocket) => void;
  dispose: () => void;
}

/**
 * Factory untuk membuat pipeline MVVM terisolasi per sesi WhatsApp
 * (store, ViewModel, router, dan View sendiri-sendiri), sementara
 * mediaQueue tetap 1 singleton global di src/utils/queue.ts.
 */
export function createSessionRuntime(
  sessionId: string,
  log = defaultLogger.child({ session: sessionId })
): SessionRuntime {
  const container = createBotContainer({ logger: log });
  const router = container.router;
  const ivanVM = container.viewModels.ivanVM;
  const gameVM = container.viewModels.gameVM;
  const settingsVM = container.viewModels.settingsVM;
  const whatsAppView = container.whatsAppView;

  return {
    sessionId,
    router,
    ivanVM,
    gameVM,
    settingsVM,
    whatsAppView,
    bindSocket: (sock: WASocket) => whatsAppView.bindSocket(sock),
    dispose: () => container.dispose(),
  };
}
