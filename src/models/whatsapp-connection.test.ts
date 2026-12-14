import assert from 'node:assert/strict';
import test from 'node:test';
import type { SettingsRepository } from './settings.repository.js';
import { resolveSenderJids } from './whatsapp-connection.js';
import { SettingsViewModel } from '../viewmodels/settings.vm.js';

const settingsRepository: SettingsRepository = {
  isBanned: async () => false,
  setBanned: async () => undefined,
  isModerator: async () => false,
  setModerator: async () => undefined,
  getMode: async () => 'public',
  setMode: async () => undefined,
  isWelcomeEnabled: async () => false,
  setWelcomeEnabled: async () => undefined,
};

test('owner lookup resolves LID senders to their phone JID in groups and direct chats', () => {
  const phoneJid = '6281234567890@s.whatsapp.net';
  const ownerViewModel = new SettingsViewModel(settingsRepository, [phoneJid]);

  const groupSender = resolveSenderJids({
    remoteJid: 'group@g.us',
    participant: 'owner-lid@lid',
    participantAlt: phoneJid,
  }, true);
  assert.equal(groupSender.senderId, phoneJid);
  assert.equal(groupSender.alternateSenderId, 'owner-lid@lid');
  assert.equal(
    ownerViewModel.isOwnerUser(groupSender.senderId, groupSender.alternateSenderId),
    true
  );

  const directSender = resolveSenderJids({
    remoteJid: 'owner-lid@lid',
    remoteJidAlt: phoneJid,
  }, false);
  assert.equal(directSender.senderId, phoneJid);
  assert.equal(ownerViewModel.isOwnerUser(directSender.senderId), true);
});
