import {
  ASPECT_RATIOS,
  AUDIO_TRACKS,
  DEFAULT_BUTTON_MAP,
  DEFAULT_RESPONSE_SETTINGS,
  DEFAULT_SHARP_BUTTONS,
  INPUT_SOURCES,
  PICTURE_MODES,
  SLEEP_STEPS,
  SOUND_MODES,
} from '../data/sharpButtons';
import type {
  ButtonSignalConfig,
  RemoteButtonConfig,
  RemoteProfile,
  ResponseSettings,
  SignalProtocol,
  TvConnectionMode,
} from '../types/remote';
import type { TvState } from '../types/remote';

const VALID_PROTOCOLS: SignalProtocol[] = [
  'android_tv',
  'adb_tcp',
  'ir_sharp',
  'ir_nec',
  'http',
  'ws',
];

function cycle<T>(list: T[], current: T): T {
  const idx = list.indexOf(current);
  return list[(idx + 1) % list.length];
}

export function formatSignalPreview(button: RemoteButtonConfig): string {
  const s = button.signal;
  switch (s.protocol) {
    case 'android_tv':
      return `${s.androidKeyName} (${s.androidKeyCode})`;
    case 'adb_tcp':
      return `input keyevent ${s.androidKeyCode}`;
    case 'ir_sharp':
      return `SHARP ${s.irSharpAddress}:${s.irSharpCommand} ×${s.repeatCount}`;
    case 'ir_nec':
      return `NEC ${s.irNecHex} ×${s.repeatCount}`;
    case 'http':
      return `${s.httpMethod} ${s.httpUrl || '— غير مضبوط —'}`;
    case 'ws':
      return `WS ${s.wsPayload.slice(0, 42)}`;
    default:
      return `${s.androidKeyName} (${s.androidKeyCode})`;
  }
}

export function applyCommandToTvState(
  prev: TvState,
  button: RemoteButtonConfig,
  responseMs: number,
  now = Date.now(),
): TvState {
  const signalCode = formatSignalPreview(button);
  const base: TvState = {
    ...prev,
    lastActionLabel: button.labelAr,
    lastSignalCode: signalCode,
    lastResponseMs: Math.max(0, Math.round(responseMs)),
    lastActionAt: now,
  };

  if (button.id === 'power') {
    return {
      ...base,
      power: !prev.power,
      menuOpen: false,
      settingsOpen: false,
      epgOpen: false,
      chListOpen: false,
      teletextOpen: false,
      voiceListening: false,
    };
  }

  // When TV is off, other buttons do not wake unless power is pressed
  if (!prev.power) {
    return {
      ...base,
      lastActionLabel: `${button.labelAr} (الشاشة مغلقة)`,
    };
  }

  switch (button.id) {
    case 'vol_up':
      return {
        ...base,
        volume: Math.min(100, prev.volume + 2),
        muted: false,
      };
    case 'vol_down':
      return {
        ...base,
        volume: Math.max(0, prev.volume - 2),
        muted: false,
      };
    case 'mute':
      return { ...base, muted: !prev.muted };
    case 'ch_up': {
      const nextCh = prev.channel >= 999 ? 1 : prev.channel + 1;
      return {
        ...base,
        prevChannel: prev.channel,
        channel: nextCh,
        digitBuffer: '',
        activeApp: 'البث المباشر',
      };
    }
    case 'ch_down': {
      const nextCh = prev.channel <= 1 ? 999 : prev.channel - 1;
      return {
        ...base,
        prevChannel: prev.channel,
        channel: nextCh,
        digitBuffer: '',
        activeApp: 'البث المباشر',
      };
    }
    case 'prev_ch':
      return {
        ...base,
        channel: prev.prevChannel,
        prevChannel: prev.channel,
        digitBuffer: '',
      };
    case 'input': {
      const nextInput = cycle(INPUT_SOURCES, prev.inputSource);
      return {
        ...base,
        inputSource: nextInput,
        activeApp: nextInput.startsWith('TV') ? 'البث المباشر' : nextInput,
        menuOpen: false,
        settingsOpen: false,
      };
    }
    case 'picture':
      return { ...base, pictureMode: cycle(PICTURE_MODES, prev.pictureMode) };
    case 'sound':
      return { ...base, soundMode: cycle(SOUND_MODES, prev.soundMode) };
    case 'aspect':
      return { ...base, aspectRatio: cycle(ASPECT_RATIOS, prev.aspectRatio) };
    case 'subtitle':
      return { ...base, subtitleEnabled: !prev.subtitleEnabled };
    case 'audio':
      return { ...base, audioTrack: cycle(AUDIO_TRACKS, prev.audioTrack) };
    case 'sleep':
      return { ...base, sleepMinutes: cycle(SLEEP_STEPS, prev.sleepMinutes) };
    case 'freeze':
      return { ...base, isFrozen: !prev.isFrozen };
    case 'text':
      return { ...base, teletextOpen: !prev.teletextOpen, menuOpen: false, epgOpen: false };
    case 'epg':
      return { ...base, epgOpen: !prev.epgOpen, menuOpen: false, teletextOpen: false, chListOpen: false };
    case 'ch_list':
      return { ...base, chListOpen: !prev.chListOpen, menuOpen: false, epgOpen: false };
    case 'info':
      return { ...base, infoVisible: !prev.infoVisible };
    case 'menu':
      return { ...base, menuOpen: !prev.menuOpen, settingsOpen: false, chListOpen: false };
    case 'settings':
      return { ...base, settingsOpen: !prev.settingsOpen, menuOpen: false };
    case 'home':
      return {
        ...base,
        activeApp: 'الصفحة الرئيسية',
        menuOpen: false,
        settingsOpen: false,
        epgOpen: false,
        chListOpen: false,
        teletextOpen: false,
        voiceListening: false,
        digitBuffer: '',
      };
    case 'back':
      return {
        ...base,
        menuOpen: false,
        settingsOpen: false,
        epgOpen: false,
        chListOpen: false,
        teletextOpen: false,
        voiceListening: false,
        infoVisible: false,
        digitBuffer: prev.digitBuffer.slice(0, -1),
      };
    case 'voice':
      return { ...base, voiceListening: !prev.voiceListening };
    case 'app_netflix':
      return { ...base, activeApp: 'Netflix', menuOpen: false, settingsOpen: false, epgOpen: false };
    case 'app_youtube':
      return { ...base, activeApp: 'YouTube', menuOpen: false, settingsOpen: false, epgOpen: false };
    case 'app_prime':
      return { ...base, activeApp: 'Prime Video', menuOpen: false, settingsOpen: false, epgOpen: false };
    case 'app_apps':
      return { ...base, activeApp: 'التطبيقات', menuOpen: false, settingsOpen: false, epgOpen: false };
    case 'media_play_pause':
      return { ...base, isPlaying: !prev.isPlaying, isFrozen: false };
    case 'media_stop':
      return { ...base, isPlaying: false, isRecording: false };
    case 'media_rec':
      return { ...base, isRecording: !prev.isRecording };
    case 'num_del':
      return { ...base, digitBuffer: prev.digitBuffer.slice(0, -1) };
    case 'dpad_ok': {
      if (prev.digitBuffer.length > 0) {
        const parsed = parseInt(prev.digitBuffer, 10);
        if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 999) {
          return {
            ...base,
            prevChannel: prev.channel,
            channel: parsed,
            digitBuffer: '',
            activeApp: 'البث المباشر',
          };
        }
      }
      return { ...base, voiceListening: false };
    }
    default: {
      if (button.id.startsWith('num_')) {
        const digit = button.id.replace('num_', '');
        if (/^[0-9]$/.test(digit)) {
          const nextBuf = `${prev.digitBuffer}${digit}`.slice(-3);
          const chNum = parseInt(nextBuf, 10);
          return {
            ...base,
            digitBuffer: nextBuf,
            channel: chNum >= 1 && chNum <= 999 ? chNum : prev.channel,
            activeApp: 'البث المباشر',
          };
        }
      }
      return base;
    }
  }
}

export function isValidHex(value: string): boolean {
  return /^0x[0-9a-fA-F]{2,16}$/.test(value.trim());
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isBlockedCloudHost(host: string): boolean {
  const h = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '169.254.169.254' ||
    h === 'metadata.google.internal' ||
    h.startsWith('127.') ||
    h.startsWith('169.254.')
  ) {
    return true;
  }
  return false;
}

export function validateButtonSignal(draft: ButtonSignalConfig): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  if (!VALID_PROTOCOLS.includes(draft.protocol)) {
    errors.protocol = 'بروتوكول الإشارة غير مدعوم';
  }
  if (!Number.isInteger(draft.androidKeyCode) || draft.androidKeyCode < 0 || draft.androidKeyCode > 999) {
    errors.androidKeyCode = 'كود Android KeyCode يجب أن يكون رقمًا بين 0 و 999';
  }
  if (!draft.androidKeyName.trim()) {
    errors.androidKeyName = 'اسم الأمر KEYCODE مطلوب';
  }
  if (!isValidHex(draft.irSharpAddress)) {
    errors.irSharpAddress = 'عنوان Sharp IR يجب أن يبدأ بـ 0x مثل 0x01';
  }
  if (!isValidHex(draft.irSharpCommand)) {
    errors.irSharpCommand = 'أمر Sharp IR يجب أن يبدأ بـ 0x مثل 0x16';
  }
  if (!isValidHex(draft.irNecHex)) {
    errors.irNecHex = 'كود NEC Hex يجب أن يبدأ بـ 0x مثل 0x40BF48B7';
  }
  if (draft.protocol === 'http') {
    if (!draft.httpUrl.trim()) {
      errors.httpUrl = 'أدخل رابط HTTP لتفعيل هذا البروتوكول';
    } else if (!isSafeHttpUrl(draft.httpUrl)) {
      errors.httpUrl = 'الرابط يجب أن يبدأ بـ http:// أو https://';
    }
  }
  if (!Number.isInteger(draft.repeatCount) || draft.repeatCount < 1 || draft.repeatCount > 10) {
    errors.repeatCount = 'عدد التكرار بين 1 و 10';
  }
  if (!Number.isInteger(draft.holdRepeatMs) || draft.holdRepeatMs < 40 || draft.holdRepeatMs > 1000) {
    errors.holdRepeatMs = 'سرعة التكرار عند الضغط المطول بين 40 و 1000 مللي ثانية';
  }
  if (!Number.isInteger(draft.delayMs) || draft.delayMs < 0 || draft.delayMs > 2000) {
    errors.delayMs = 'التأخير بين 0 و 2000 مللي ثانية';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateDeviceInput(input: {
  name: string;
  ip: string;
  port: number;
  protocol: TvConnectionMode;
  bridgeUrl?: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!input.name.trim()) {
    errors.name = 'أدخل اسم الشاشة للتمييز بينها';
  }
  const host = input.ip.trim();
  const ipv4Ok =
    /^(\d{1,3}\.){3}\d{1,3}$/.test(host) &&
    host.split('.').every((oct) => {
      const n = Number(oct);
      return n >= 0 && n <= 255;
    });
  const looksLikeDottedNumeric = /^[\d.]+$/.test(host);
  const hostnameOk =
    !looksLikeDottedNumeric &&
    /^[a-zA-Z0-9][a-zA-Z0-9.-]{1,62}[a-zA-Z0-9]$/.test(host);

  if (!host) {
    errors.ip = 'عنوان IP للشاشة مطلوب';
  } else if (!ipv4Ok && !hostnameOk) {
    errors.ip = 'صيغة عنوان IP غير صحيحة (مثال: 192.168.1.42)';
  }
  if (!Number.isInteger(input.port) || input.port < 1 || input.port > 65535) {
    errors.port = 'رقم المنفذ يجب أن يكون بين 1 و 65535';
  }
  if (input.bridgeUrl && input.bridgeUrl.trim() && !isSafeHttpUrl(input.bridgeUrl)) {
    errors.bridgeUrl = 'رابط الجسر المحلي يجب أن يبدأ بـ http:// أو https://';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function mergeButtonPatch(
  buttons: RemoteButtonConfig[],
  id: string,
  signalPatch: Partial<ButtonSignalConfig>,
  labelAr?: string,
): RemoteButtonConfig[] {
  return buttons.map((btn) => {
    if (btn.id !== id) return btn;
    return {
      ...btn,
      labelAr: labelAr !== undefined && labelAr.trim() ? labelAr.trim() : btn.labelAr,
      isCustomized: true,
      signal: {
        ...btn.signal,
        ...signalPatch,
      },
    };
  });
}

export function resetSingleButton(
  buttons: RemoteButtonConfig[],
  id: string,
): RemoteButtonConfig[] {
  const original = DEFAULT_BUTTON_MAP[id];
  if (!original) return buttons;
  return buttons.map((btn) => (btn.id === id ? structuredClone(original) : btn));
}

export function exportProfileJson(profile: RemoteProfile): string {
  return JSON.stringify(profile, null, 2);
}

export function importProfileJson(raw: string): {
  ok: boolean;
  profile?: RemoteProfile;
  error?: string;
} {
  try {
    const parsed = JSON.parse(raw) as Partial<RemoteProfile>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.buttons)) {
      return { ok: false, error: 'صيغة الملف غير صحيحة: قائمة الأزرار غير موجودة' };
    }

    const sanitizedButtons = DEFAULT_SHARP_BUTTONS.map((def) => {
      const match = parsed.buttons?.find((b) => b && b.id === def.id);
      if (!match || !match.signal) return structuredClone(def);
      const mergedSignal: ButtonSignalConfig = {
        ...def.signal,
        ...match.signal,
      };
      const check = validateButtonSignal(mergedSignal);
      if (!check.valid) return structuredClone(def);
      return {
        ...def,
        labelAr: typeof match.labelAr === 'string' && match.labelAr.trim() ? match.labelAr.trim() : def.labelAr,
        isCustomized: Boolean(match.isCustomized),
        signal: mergedSignal,
      };
    });

    const sanitizedSettings: ResponseSettings = {
      ...DEFAULT_RESPONSE_SETTINGS,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
    };

    return {
      ok: true,
      profile: {
        version: typeof parsed.version === 'number' ? parsed.version : 1,
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'ملف شارب مستورد',
        tvModel: typeof parsed.tvModel === 'string' ? parsed.tvModel : 'Sharp AQUOS 65" Android TV',
        exportedAt: new Date().toISOString(),
        buttons: sanitizedButtons,
        macros: Array.isArray(parsed.macros) ? parsed.macros : [],
        settings: sanitizedSettings,
      },
    };
  } catch {
    return { ok: false, error: 'تعذّر قراءة ملف JSON — تأكد من سلامة الملف' };
  }
}

export function isValidPairingPin(pin: string): boolean {
  const cleaned = pin.trim().toUpperCase();
  return /^[0-9A-F]{6}$/.test(cleaned) || /^[0-9]{4,8}$/.test(cleaned);
}
