import assert from 'node:assert/strict';
import test from 'node:test';
import type { WAMessage } from '@whiskeysockets/baileys';
import type { AutoSholatViewModel } from '../viewmodels/auto-sholat.vm.js';
import type { WASocket } from './whatsapp.view.js';
import { WhatsAppView } from './whatsapp.view.js';

type SentCall = {
  content: Record<string, unknown>;
  hasQuoted: boolean;
};

function createView(options: {
  sendMessage: (content: Record<string, unknown>, hasQuoted: boolean) => Promise<void>;
  refreshMediaConn?: (force: boolean) => Promise<void>;
  autoSholatVM?: AutoSholatViewModel;
}) {
  const calls: SentCall[] = [];
  let refreshCount = 0;
  const socket = {
    user: { id: 'bot@s.whatsapp.net' },
    sendPresenceUpdate: async () => undefined,
    sendMessage: async (
      _chatId: string,
      content: unknown,
      sendOptions?: { quoted?: unknown }
    ) => {
      const record = content as Record<string, unknown>;
      const hasQuoted = Boolean(sendOptions?.quoted);
      calls.push({ content: record, hasQuoted });
      await options.sendMessage(record, hasQuoted);
      return { key: { id: `sent-${calls.length}` } };
    },
    refreshMediaConn: async (force: boolean) => {
      refreshCount++;
      await options.refreshMediaConn?.(force);
      return {};
    },
  } as unknown as WASocket;
  const view = new WhatsAppView(undefined, undefined, undefined, options.autoSholatVM);
  view.bindSocket(socket);
  view.rememberMessage({
    key: { remoteJid: 'chat@g.us', id: 'quoted-message' },
    message: { conversation: 'original message' },
  } as unknown as WAMessage);

  return {
    view,
    calls,
    get refreshCount() {
      return refreshCount;
    },
  };
}

test('disables auto-sholat reminders for groups that reject access with 403', async (t) => {
  const groupJid = '120363400144997914@g.us';
  let disabledGroup = '';
  let finishDisable!: () => void;
  const disabled = new Promise<void>((resolve) => {
    finishDisable = resolve;
  });
  const autoSholatVM = {
    checkDueNotifications: async () => [{ jid: groupJid, text: 'Waktunya sholat' }],
    disableSubscription: async (jid: string) => {
      disabledGroup = jid;
      finishDisable();
      return true;
    },
  } as unknown as AutoSholatViewModel;
  const fixture = createView({
    sendMessage: async () => {
      throw Object.assign(new Error('forbidden'), {
        data: 403,
        isBoom: true,
        output: { statusCode: 500 },
      });
    },
    autoSholatVM,
  });
  t.after(() => fixture.view.dispose());

  fixture.view.startAutoSholatScheduler();
  await disabled;
  assert.equal(disabledGroup, groupJid);
});

test('media upload failure refreshes media connection and retries once with quoted intact', async (t) => {
  let imageAttempts = 0;
  const fixture = createView({
    sendMessage: async (content) => {
      if ('image' in content && imageAttempts++ === 0) {
        throw new Error('Media upload failed on all hosts');
      }
    },
    refreshMediaConn: async (force) => {
      assert.equal(force, true);
    },
  });
  t.after(() => fixture.view.dispose());

  await fixture.view.sendImage(
    'chat@g.us',
    Buffer.from('image'),
    '',
    'quoted-message'
  );

  const imageCalls = fixture.calls.filter((call) => 'image' in call.content);
  assert.equal(imageCalls.length, 2);
  assert.ok(imageCalls.every((call) => call.hasQuoted));
  assert.equal(fixture.refreshCount, 1);
  assert.equal(fixture.calls.some((call) => 'text' in call.content), false);
});

test('persistent media upload failure sends text fallback without an unquoted media retry', async (t) => {
  const fixture = createView({
    sendMessage: async (content) => {
      if ('image' in content) throw new Error('upload failed');
    },
    refreshMediaConn: async (force) => {
      assert.equal(force, true);
    },
  });
  t.after(() => fixture.view.dispose());

  await fixture.view.sendImage(
    'chat@g.us',
    Buffer.from('image'),
    '',
    'quoted-message'
  );

  const imageCalls = fixture.calls.filter((call) => 'image' in call.content);
  assert.equal(imageCalls.length, 2);
  assert.ok(imageCalls.every((call) => call.hasQuoted));
  assert.equal(fixture.refreshCount, 1);
  const fallback = fixture.calls.find((call) => 'text' in call.content);
  assert.equal(
    fallback?.content.text,
    '⚠️ Gagal mengunggah media ke server WhatsApp. Silakan coba beberapa saat lagi.'
  );
  assert.equal(fallback?.hasQuoted, false);
});

test('refresh failure sends fallback without retrying the media upload', async (t) => {
  const fixture = createView({
    sendMessage: async (content) => {
      if ('image' in content) throw new Error('Media upload failed');
    },
    refreshMediaConn: async () => {
      throw new Error('media connection refresh failed');
    },
  });
  t.after(() => fixture.view.dispose());

  await fixture.view.sendImage(
    'chat@g.us',
    Buffer.from('image'),
    '',
    'quoted-message'
  );

  assert.equal(fixture.calls.filter((call) => 'image' in call.content).length, 1);
  assert.equal(fixture.refreshCount, 1);
  assert.ok(fixture.calls.some((call) =>
    call.content.text ===
    '⚠️ Gagal mengunggah media ke server WhatsApp. Silakan coba beberapa saat lagi.'
  ));
});

test('non-upload quoted failures retain the previous retry without quoted', async (t) => {
  let imageAttempts = 0;
  const fixture = createView({
    sendMessage: async (content) => {
      if ('image' in content && imageAttempts++ === 0) {
        throw new Error('quoted message rejected');
      }
    },
  });
  t.after(() => fixture.view.dispose());

  await fixture.view.sendImage(
    'chat@g.us',
    Buffer.from('image'),
    '',
    'quoted-message'
  );

  const imageCalls = fixture.calls.filter((call) => 'image' in call.content);
  assert.equal(imageCalls.length, 2);
  assert.equal(imageCalls[0]?.hasQuoted, true);
  assert.equal(imageCalls[1]?.hasQuoted, false);
  assert.equal(fixture.refreshCount, 0);
});
