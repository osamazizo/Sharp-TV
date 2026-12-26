import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BUTTON_MAP, DEFAULT_SHARP_BUTTONS, INITIAL_TV_STATE } from '../data/sharpButtons';
import {
  applyCommandToTvState,
  exportProfileJson,
  formatSignalPreview,
  importProfileJson,
  isBlockedCloudHost,
  isValidPairingPin,
  mergeButtonPatch,
  resetSingleButton,
  validateButtonSignal,
  validateDeviceInput,
} from './remoteEngine';

test('power button toggles TV state and clears open overlays', () => {
  const opened = { ...INITIAL_TV_STATE, menuOpen: true, epgOpen: true };
  const afterOff = applyCommandToTvState(opened, DEFAULT_BUTTON_MAP.power, 3);
  assert.equal(afterOff.power, false);
  assert.equal(afterOff.menuOpen, false);
  assert.equal(afterOff.epgOpen, false);

  const afterOn = applyCommandToTvState(afterOff, DEFAULT_BUTTON_MAP.power, 2);
  assert.equal(afterOn.power, true);
});

test('volume clamps between 0 and 100 and unmutes on adjust', () => {
  const mutedHigh = { ...INITIAL_TV_STATE, volume: 99, muted: true };
  const up = applyCommandToTvState(mutedHigh, DEFAULT_BUTTON_MAP.vol_up, 1);
  assert.equal(up.volume, 100);
  assert.equal(up.muted, false);

  const low = { ...INITIAL_TV_STATE, volume: 1 };
  const down = applyCommandToTvState(low, DEFAULT_BUTTON_MAP.vol_down, 1);
  assert.equal(down.volume, 0);
});

test('channel up/down tracks previous channel and wraps safely', () => {
  const s1 = { ...INITIAL_TV_STATE, channel: 999, prevChannel: 5 };
  const wrappedUp = applyCommandToTvState(s1, DEFAULT_BUTTON_MAP.ch_up, 2);
  assert.equal(wrappedUp.channel, 1);
  assert.equal(wrappedUp.prevChannel, 999);

  const swapped = applyCommandToTvState(wrappedUp, DEFAULT_BUTTON_MAP.prev_ch, 1);
  assert.equal(swapped.channel, 999);
});

test('digit entry builds channel buffer and updates active channel', () => {
  const s1 = applyCommandToTvState(INITIAL_TV_STATE, DEFAULT_BUTTON_MAP.num_4, 1);
  const s2 = applyCommandToTvState(s1, DEFAULT_BUTTON_MAP.num_2, 1);
  assert.equal(s2.digitBuffer, '42');
  assert.equal(s2.channel, 42);
  const ok = applyCommandToTvState(s2, DEFAULT_BUTTON_MAP.dpad_ok, 1);
  assert.equal(ok.digitBuffer, '');
  assert.equal(ok.channel, 42);
});

test('formatSignalPreview reflects selected protocol', () => {
  const customAdb = mergeButtonPatch(DEFAULT_SHARP_BUTTONS, 'power', {
    protocol: 'adb_tcp',
    androidKeyCode: 26,
  }).find((b) => b.id === 'power')!;
  assert.equal(formatSignalPreview(customAdb), 'input keyevent 26');

  const customIr = mergeButtonPatch(DEFAULT_SHARP_BUTTONS, 'power', {
    protocol: 'ir_sharp',
    irSharpAddress: '0x01',
    irSharpCommand: '0x16',
    repeatCount: 2,
  }).find((b) => b.id === 'power')!;
  assert.equal(formatSignalPreview(customIr), 'SHARP 0x01:0x16 ×2');
});

test('validateButtonSignal catches bad hex, bad HTTP url, and out-of-range keycode', () => {
  const bad = {
    ...DEFAULT_BUTTON_MAP.power.signal,
    protocol: 'http' as const,
    httpUrl: 'javascript:alert(1)',
    irNecHex: 'NOT_HEX',
    androidKeyCode: 5000,
    repeatCount: 99,
  };
  const result = validateButtonSignal(bad);
  assert.equal(result.valid, false);
  assert.ok(result.errors.httpUrl);
  assert.ok(result.errors.irNecHex);
  assert.ok(result.errors.androidKeyCode);
  assert.ok(result.errors.repeatCount);
});

test('validateDeviceInput checks IPv4, port, and bridge URL scheme', () => {
  const ok = validateDeviceInput({
    name: 'Sharp Living',
    ip: '192.168.1.42',
    port: 6466,
    protocol: 'lan_bridge',
    bridgeUrl: 'http://192.168.1.10:8765/command',
  });
  assert.equal(ok.valid, true);

  const bad = validateDeviceInput({
    name: '',
    ip: '999.999.1.1',
    port: 70000,
    protocol: 'lan_bridge',
    bridgeUrl: 'javascript:void(0)',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.ip);
  assert.ok(bad.errors.port);
  assert.ok(bad.errors.bridgeUrl);
});

test('isBlockedCloudHost blocks loopback and link-local metadata addresses', () => {
  assert.equal(isBlockedCloudHost('127.0.0.1'), true);
  assert.equal(isBlockedCloudHost('localhost'), true);
  assert.equal(isBlockedCloudHost('169.254.169.254'), true);
  assert.equal(isBlockedCloudHost('::1'), true);
  assert.equal(isBlockedCloudHost('192.168.1.42'), false);
});

test('resetSingleButton restores default Sharp mapping after customization', () => {
  const customized = mergeButtonPatch(DEFAULT_SHARP_BUTTONS, 'vol_up', {
    androidKeyCode: 99,
    protocol: 'ir_nec',
  });
  const btnAfterEdit = customized.find((b) => b.id === 'vol_up')!;
  assert.equal(btnAfterEdit.isCustomized, true);
  assert.equal(btnAfterEdit.signal.androidKeyCode, 99);

  const restored = resetSingleButton(customized, 'vol_up').find((b) => b.id === 'vol_up')!;
  assert.equal(restored.isCustomized, false);
  assert.equal(restored.signal.androidKeyCode, 24);
  assert.equal(restored.signal.protocol, 'android_tv');
});

test('exportProfileJson and importProfileJson round-trip safely', () => {
  const customized = mergeButtonPatch(DEFAULT_SHARP_BUTTONS, 'mute', {
    irNecHex: '0x40BF9966',
  });
  const raw = exportProfileJson({
    version: 1,
    name: 'شارب 65 المعاير',
    tvModel: '4T-C65DL1X',
    exportedAt: '2026-01-01T00:00:00.000Z',
    buttons: customized,
    macros: [],
    settings: {
      hapticsEnabled: true,
      soundEnabled: false,
      keyboardEnabled: true,
      turboRepeatMs: 100,
      commandTimeoutMs: 1000,
      optimisticUi: true,
      showSignalCodeOnRemote: true,
    },
  });
  const parsed = importProfileJson(raw);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.profile?.name, 'شارب 65 المعاير');
  assert.equal(
    parsed.profile?.buttons.find((b) => b.id === 'mute')?.signal.irNecHex,
    '0x40BF9966',
  );
  assert.equal(importProfileJson('{broken json').ok, false);
});

test('isValidPairingPin validates Android TV 6-hex and numeric PINs', () => {
  assert.equal(isValidPairingPin('A1B2C3'), true);
  assert.equal(isValidPairingPin('482910'), true);
  assert.equal(isValidPairingPin('12'), false);
  assert.equal(isValidPairingPin('ZZZ111'), false);
});
