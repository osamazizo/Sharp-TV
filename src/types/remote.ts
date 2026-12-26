export type SignalProtocol =
  | 'android_tv'
  | 'adb_tcp'
  | 'ir_sharp'
  | 'ir_nec'
  | 'http'
  | 'ws';

export type ButtonCategory =
  | 'power'
  | 'navigation'
  | 'volume_channel'
  | 'apps'
  | 'media'
  | 'colors'
  | 'numbers'
  | 'utility';

export interface ButtonSignalConfig {
  protocol: SignalProtocol;
  androidKeyCode: number;
  androidKeyName: string;
  irSharpAddress: string;
  irSharpCommand: string;
  irNecHex: string;
  httpUrl: string;
  httpMethod: 'GET' | 'POST';
  httpBody: string;
  wsPayload: string;
  repeatCount: number;
  holdRepeatMs: number;
  delayMs: number;
  customNote: string;
}

export interface RemoteButtonConfig {
  id: string;
  labelAr: string;
  labelEn: string;
  shortLabel: string;
  category: ButtonCategory;
  shortcutKey?: string;
  iconName?: string;
  isCustomized?: boolean;
  signal: ButtonSignalConfig;
}

export type TvConnectionMode = 'simulator' | 'lan_bridge' | 'adb_bridge' | 'android_tv_v2';

export interface TvDevice {
  id: string;
  name: string;
  model: string;
  ip: string;
  port: number;
  mac?: string;
  protocol: TvConnectionMode;
  source: 'ssdp' | 'subnet' | 'manual' | 'simulator';
  paired: boolean;
  requiresPin: boolean;
  bridgeUrl?: string;
  latencyMs?: number;
  lastSeen: string;
  capabilities?: string[];
  osVersion?: string;
}

export interface TvState {
  power: boolean;
  volume: number;
  muted: boolean;
  channel: number;
  prevChannel: number;
  digitBuffer: string;
  inputSource: string;
  activeApp: string;
  pictureMode: string;
  soundMode: string;
  aspectRatio: string;
  subtitleEnabled: boolean;
  audioTrack: string;
  sleepMinutes: number;
  isPlaying: boolean;
  isRecording: boolean;
  isFrozen: boolean;
  teletextOpen: boolean;
  epgOpen: boolean;
  menuOpen: boolean;
  settingsOpen: boolean;
  infoVisible: boolean;
  chListOpen: boolean;
  voiceListening: boolean;
  lastActionLabel: string;
  lastSignalCode: string;
  lastResponseMs: number;
  lastActionAt: number;
}

export interface CommandLogEntry {
  id: string;
  buttonId: string;
  labelAr: string;
  protocol: SignalProtocol;
  payload: string;
  responseMs: number;
  status: 'sent' | 'simulated' | 'error';
  detail?: string;
  timestamp: number;
}

export interface MacroStep {
  buttonId: string;
  delayAfterMs: number;
}

export interface MacroAction {
  id: string;
  name: string;
  description: string;
  steps: MacroStep[];
}

export interface ResponseSettings {
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  keyboardEnabled: boolean;
  turboRepeatMs: number;
  commandTimeoutMs: number;
  optimisticUi: boolean;
  showSignalCodeOnRemote: boolean;
}

export interface RemoteProfile {
  version: number;
  name: string;
  tvModel: string;
  exportedAt: string;
  buttons: RemoteButtonConfig[];
  macros: MacroAction[];
  settings: ResponseSettings;
}

export type AppView = 'remote' | 'network' | 'signals' | 'profile';

export interface DiscoveryResponse {
  ok: boolean;
  environment: 'local_lan' | 'cloud_isolated';
  subnets: string[];
  scanDurationMs: number;
  devices: TvDevice[];
  message: string;
}

export interface CommandDispatchResult {
  ok: boolean;
  status: 'sent' | 'simulated' | 'error';
  responseMs: number;
  payload: string;
  detail?: string;
}
