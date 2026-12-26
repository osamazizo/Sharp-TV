import type {
  ButtonCategory,
  MacroAction,
  RemoteButtonConfig,
  ResponseSettings,
  SignalProtocol,
  TvDevice,
  TvState,
} from '../types/remote';

export const PROTOCOL_LABELS: Record<SignalProtocol, string> = {
  android_tv: 'Android TV v2',
  adb_tcp: 'ADB عبر الواي فاي',
  ir_sharp: 'أشعة Sharp 15-bit',
  ir_nec: 'أشعة IR NEC',
  http: 'طلب HTTP مخصص',
  ws: 'WebSocket مخصص',
};

export const CATEGORY_LABELS: Record<ButtonCategory | 'all', string> = {
  all: 'الكل',
  power: 'الطاقة والمداخل',
  utility: 'إعدادات الشاشة',
  navigation: 'التنقل والتحكم',
  volume_channel: 'الصوت والقنوات',
  apps: 'التطبيقات السريعة',
  media: 'التشغيل والوسائط',
  colors: 'الأزرار الملونة',
  numbers: 'لوحة الأرقام',
};

export const INPUT_SOURCES = [
  'TV (البث المباشر)',
  'HDMI 1 (eARC)',
  'HDMI 2 (4K 60Hz)',
  'HDMI 3',
  'HDMI 4',
  'AV / Composite',
];

export const PICTURE_MODES = ['قياسي', 'ديناميكي', 'سينما', 'ألعاب', 'رياضة', 'موفر طاقة'];
export const SOUND_MODES = ['قياسي', 'سينما', 'أخبار', 'موسيقى', 'Dolby Audio'];
export const ASPECT_RATIOS = ['تلقائي', '16:9 عريض', 'تكبير', 'نقطة لنقطة', '4:3'];
export const AUDIO_TRACKS = ['العربية (Stereo)', 'الإنجليزية (Dolby 5.1)', 'وصف صوتي'];
export const SLEEP_STEPS = [0, 15, 30, 60, 90, 120];

export const DEFAULT_RESPONSE_SETTINGS: ResponseSettings = {
  hapticsEnabled: true,
  soundEnabled: true,
  keyboardEnabled: true,
  turboRepeatMs: 110,
  commandTimeoutMs: 1200,
  optimisticUi: true,
  showSignalCodeOnRemote: true,
};

export const INITIAL_TV_STATE: TvState = {
  power: true,
  volume: 28,
  muted: false,
  channel: 12,
  prevChannel: 7,
  digitBuffer: '',
  inputSource: INPUT_SOURCES[0],
  activeApp: 'الصفحة الرئيسية',
  pictureMode: PICTURE_MODES[0],
  soundMode: SOUND_MODES[0],
  aspectRatio: ASPECT_RATIOS[0],
  subtitleEnabled: false,
  audioTrack: AUDIO_TRACKS[0],
  sleepMinutes: 0,
  isPlaying: true,
  isRecording: false,
  isFrozen: false,
  teletextOpen: false,
  epgOpen: false,
  menuOpen: false,
  settingsOpen: false,
  infoVisible: false,
  chListOpen: false,
  voiceListening: false,
  lastActionLabel: 'جاهز للأمر',
  lastSignalCode: 'KEYCODE_HOME (3)',
  lastResponseMs: 0,
  lastActionAt: 0,
};

function makeBtn(
  id: string,
  labelAr: string,
  labelEn: string,
  shortLabel: string,
  category: ButtonCategory,
  androidKeyCode: number,
  androidKeyName: string,
  irSharpCommand: string,
  irNecHex: string,
  options: {
    shortcutKey?: string;
    iconName?: string;
    holdRepeatMs?: number;
    repeatCount?: number;
    delayMs?: number;
  } = {},
): RemoteButtonConfig {
  return {
    id,
    labelAr,
    labelEn,
    shortLabel,
    category,
    shortcutKey: options.shortcutKey,
    iconName: options.iconName,
    isCustomized: false,
    signal: {
      protocol: 'android_tv',
      androidKeyCode,
      androidKeyName,
      irSharpAddress: '0x01',
      irSharpCommand,
      irNecHex,
      httpUrl: '',
      httpMethod: 'POST',
      httpBody: JSON.stringify({ key: androidKeyName, code: androidKeyCode }),
      wsPayload: JSON.stringify({ type: 'key', name: androidKeyName, code: androidKeyCode }),
      repeatCount: options.repeatCount ?? 1,
      holdRepeatMs: options.holdRepeatMs ?? 160,
      delayMs: options.delayMs ?? 0,
      customNote: '',
    },
  };
}

/**
 * Complete Sharp 65" AQUOS Android TV / Google TV remote keymap.
 * KeyEvent codes follow official Android TV KeyEvent specification.
 * IR codes provide Sharp 15-bit defaults and editable NEC hex equivalents.
 */
export const DEFAULT_SHARP_BUTTONS: RemoteButtonConfig[] = [
  // Power & Source
  makeBtn('power', 'تشغيل / إيقاف', 'Power', 'PWR', 'power', 26, 'KEYCODE_POWER', '0x16', '0x40BF48B7', { shortcutKey: 'p', iconName: 'Power' }),
  makeBtn('input', 'المصادر / HDMI', 'Input / Source', 'INPUT', 'power', 178, 'KEYCODE_TV_INPUT', '0x13', '0x40BF08F7', { shortcutKey: 'i', iconName: 'LogIn' }),
  makeBtn('sleep', 'مؤقت النوم', 'Sleep Timer', 'SLEEP', 'power', 223, 'KEYCODE_SLEEP', '0x1A', '0x40BFA857', { iconName: 'Moon' }),
  makeBtn('settings', 'الإعدادات', 'Settings', 'SET', 'power', 176, 'KEYCODE_SETTINGS', '0xC4', '0x40BF9867', { iconName: 'Settings' }),

  // Picture / Utility row
  makeBtn('picture', 'وضع الصورة', 'Picture Mode', 'PICT', 'utility', 269, 'KEYCODE_PICTURE_MODE', '0x42', '0x40BFC23D', { iconName: 'Monitor' }),
  makeBtn('sound', 'وضع الصوت', 'Sound Mode', 'SND', 'utility', 270, 'KEYCODE_SOUND_MODE', '0x43', '0x40BF22DD', { iconName: 'SlidersHorizontal' }),
  makeBtn('aspect', 'أبعاد الشاشة', 'Aspect / Wide', 'WIDE', 'utility', 271, 'KEYCODE_WIDE', '0x72', '0x40BF52AD', { iconName: 'Maximize2' }),
  makeBtn('subtitle', 'الترجمة CC', 'Subtitles / CC', 'CC', 'utility', 175, 'KEYCODE_CAPTIONS', '0x81', '0x40BF1AE5', { iconName: 'Subtitles' }),
  makeBtn('audio', 'مسار الصوت', 'Audio / MTS', 'MTS', 'utility', 222, 'KEYCODE_MEDIA_AUDIO_TRACK', '0x4E', '0x40BF728D', { iconName: 'Languages' }),
  makeBtn('info', 'معلومات', 'Info / Display', 'INFO', 'utility', 165, 'KEYCODE_INFO', '0x1B', '0x40BFC837', { iconName: 'Info' }),
  makeBtn('epg', 'دليل البرامج', 'EPG / Guide', 'GUIDE', 'utility', 172, 'KEYCODE_GUIDE', '0x94', '0x40BF5AA5', { iconName: 'Tv' }),
  makeBtn('text', 'تيلي تكست', 'Teletext', 'TEXT', 'utility', 233, 'KEYCODE_TV_TELETEXT', '0x2C', '0x40BF38C7', { iconName: 'FileText' }),
  makeBtn('freeze', 'تجميد الصورة', 'Freeze Frame', 'FRZ', 'utility', 272, 'KEYCODE_FREEZE', '0x6B', '0x40BFE817', { iconName: 'Snowflake' }),

  // Navigation & D-Pad
  makeBtn('back', 'رجوع', 'Back', 'BACK', 'navigation', 4, 'KEYCODE_BACK', '0x9F', '0x40BFA05F', { shortcutKey: 'Backspace', iconName: 'Undo2' }),
  makeBtn('home', 'الرئيسية', 'Home', 'HOME', 'navigation', 3, 'KEYCODE_HOME', '0xB2', '0x40BF629D', { shortcutKey: 'h', iconName: 'Home' }),
  makeBtn('menu', 'القائمة', 'Menu / Options', 'MENU', 'navigation', 82, 'KEYCODE_MENU', '0x24', '0x40BF58A7', { iconName: 'Menu' }),
  makeBtn('dpad_up', 'أعلى', 'D-Pad Up', 'UP', 'navigation', 19, 'KEYCODE_DPAD_UP', '0x57', '0x40BF12ED', { shortcutKey: 'ArrowUp', iconName: 'ChevronUp', holdRepeatMs: 120 }),
  makeBtn('dpad_down', 'أسفل', 'D-Pad Down', 'DOWN', 'navigation', 20, 'KEYCODE_DPAD_DOWN', '0x20', '0x40BF926D', { shortcutKey: 'ArrowDown', iconName: 'ChevronDown', holdRepeatMs: 120 }),
  makeBtn('dpad_left', 'يسار', 'D-Pad Left', 'LEFT', 'navigation', 21, 'KEYCODE_DPAD_LEFT', '0xD7', '0x40BF52AD', { shortcutKey: 'ArrowLeft', iconName: 'ChevronLeft', holdRepeatMs: 120 }),
  makeBtn('dpad_right', 'يمين', 'D-Pad Right', 'RIGHT', 'navigation', 22, 'KEYCODE_DPAD_RIGHT', '0xD8', '0x40BFD22D', { shortcutKey: 'ArrowRight', iconName: 'ChevronRight', holdRepeatMs: 120 }),
  makeBtn('dpad_ok', 'موافق OK', 'OK / Enter', 'OK', 'navigation', 23, 'KEYCODE_DPAD_CENTER', '0x52', '0x40BF32CD', { shortcutKey: 'Enter' }),
  makeBtn('voice', 'مساعد جوجل', 'Google Assistant', 'MIC', 'navigation', 231, 'KEYCODE_VOICE_ASSIST', '0xE5', '0x40BF7887', { shortcutKey: 'v', iconName: 'Mic' }),
  makeBtn('prev_ch', 'القناة السابقة', 'Return / Prev Ch', 'RET', 'navigation', 229, 'KEYCODE_LAST_CHANNEL', '0x1C', '0x40BFC03F', { iconName: 'CornerUpLeft' }),

  // Volume & Channels
  makeBtn('vol_up', 'رفع الصوت', 'Volume Up', 'VOL+', 'volume_channel', 24, 'KEYCODE_VOLUME_UP', '0x14', '0x40BF18E7', { shortcutKey: '+', iconName: 'Plus', holdRepeatMs: 95 }),
  makeBtn('vol_down', 'خفض الصوت', 'Volume Down', 'VOL-', 'volume_channel', 25, 'KEYCODE_VOLUME_DOWN', '0x15', '0x40BF9867', { shortcutKey: '-', iconName: 'Minus', holdRepeatMs: 95 }),
  makeBtn('mute', 'كتم الصوت', 'Mute', 'MUTE', 'volume_channel', 164, 'KEYCODE_VOLUME_MUTE', '0x17', '0x40BF10EF', { shortcutKey: 'm', iconName: 'VolumeX' }),
  makeBtn('ch_up', 'القناة التالية', 'Channel Up', 'CH+', 'volume_channel', 166, 'KEYCODE_CHANNEL_UP', '0x11', '0x40BF00FF', { shortcutKey: 'PageUp', iconName: 'ChevronUp', holdRepeatMs: 180 }),
  makeBtn('ch_down', 'القناة السابقة -', 'Channel Down', 'CH-', 'volume_channel', 167, 'KEYCODE_CHANNEL_DOWN', '0x12', '0x40BF807F', { shortcutKey: 'PageDown', iconName: 'ChevronDown', holdRepeatMs: 180 }),
  makeBtn('ch_list', 'قائمة القنوات', 'Channel List', 'LIST', 'volume_channel', 228, 'KEYCODE_TV_CONTENTS_MENU', '0x61', '0x40BF2AD5', { iconName: 'List' }),

  // Apps
  makeBtn('app_netflix', 'نتفليكس', 'Netflix', 'NETFLIX', 'apps', 290, 'KEYCODE_NETFLIX', '0xF1', '0x40BFE01F'),
  makeBtn('app_youtube', 'يوتيوب', 'YouTube', 'YouTube', 'apps', 291, 'KEYCODE_YOUTUBE', '0xF2', '0x40BF609F'),
  makeBtn('app_prime', 'برايم فيديو', 'Prime Video', 'prime', 'apps', 292, 'KEYCODE_PRIME_VIDEO', '0xF3', '0x40BFA05F'),
  makeBtn('app_apps', 'متجر التطبيقات', 'Apps / Play', 'APPS', 'apps', 284, 'KEYCODE_ALL_APPS', '0xF4', '0x40BF30CF', { iconName: 'LayoutGrid' }),

  // Playback / Media
  makeBtn('media_prev', 'السابق', 'Previous', 'PREV', 'media', 88, 'KEYCODE_MEDIA_PREVIOUS', '0xA4', '0x40BFE21D', { iconName: 'SkipBack' }),
  makeBtn('media_rew', 'ترجيع', 'Rewind', 'REW', 'media', 89, 'KEYCODE_MEDIA_REWIND', '0xA1', '0x40BF629D', { iconName: 'Rewind' }),
  makeBtn('media_play_pause', 'تشغيل / إيقاف مؤقت', 'Play / Pause', 'PLAY', 'media', 85, 'KEYCODE_MEDIA_PLAY_PAUSE', '0xA0', '0x40BF22DD', { shortcutKey: ' ', iconName: 'Play' }),
  makeBtn('media_stop', 'إيقاف', 'Stop', 'STOP', 'media', 86, 'KEYCODE_MEDIA_STOP', '0xA3', '0x40BFA25D', { iconName: 'Square' }),
  makeBtn('media_ff', 'تقديم سريع', 'Fast Forward', 'FF', 'media', 90, 'KEYCODE_MEDIA_FAST_FORWARD', '0xA2', '0x40BF42BD', { iconName: 'FastForward' }),
  makeBtn('media_next', 'التالي', 'Next', 'NEXT', 'media', 87, 'KEYCODE_MEDIA_NEXT', '0xA5', '0x40BF12ED', { iconName: 'SkipForward' }),
  makeBtn('media_rec', 'تسجيل PVR', 'Record', 'REC', 'media', 130, 'KEYCODE_MEDIA_RECORD', '0xA9', '0x40BF926D', { iconName: 'Circle' }),

  // Color buttons
  makeBtn('color_red', 'أحمر', 'Red Button', 'R', 'colors', 183, 'KEYCODE_PROG_RED', '0xB1', '0x40BF4EB1'),
  makeBtn('color_green', 'أخضر', 'Green Button', 'G', 'colors', 184, 'KEYCODE_PROG_GREEN', '0xB2', '0x40BF8E71'),
  makeBtn('color_yellow', 'أصفر', 'Yellow Button', 'Y', 'colors', 185, 'KEYCODE_PROG_YELLOW', '0xB3', '0x40BFC639'),
  makeBtn('color_blue', 'أزرق', 'Blue Button', 'B', 'colors', 186, 'KEYCODE_PROG_BLUE', '0xB4', '0x40BF26D9'),

  // Numeric Keypad
  makeBtn('num_1', 'رقم 1', '1', '1', 'numbers', 8, 'KEYCODE_1', '0x01', '0x40BF807F', { shortcutKey: '1' }),
  makeBtn('num_2', 'رقم 2', '2', '2', 'numbers', 9, 'KEYCODE_2', '0x02', '0x40BF40BF', { shortcutKey: '2' }),
  makeBtn('num_3', 'رقم 3', '3', '3', 'numbers', 10, 'KEYCODE_3', '0x03', '0x40BFC03F', { shortcutKey: '3' }),
  makeBtn('num_4', 'رقم 4', '4', '4', 'numbers', 11, 'KEYCODE_4', '0x04', '0x40BF20DF', { shortcutKey: '4' }),
  makeBtn('num_5', 'رقم 5', '5', '5', 'numbers', 12, 'KEYCODE_5', '0x05', '0x40BFA05F', { shortcutKey: '5' }),
  makeBtn('num_6', 'رقم 6', '6', '6', 'numbers', 13, 'KEYCODE_6', '0x06', '0x40BF609F', { shortcutKey: '6' }),
  makeBtn('num_7', 'رقم 7', '7', '7', 'numbers', 14, 'KEYCODE_7', '0x07', '0x40BFE01F', { shortcutKey: '7' }),
  makeBtn('num_8', 'رقم 8', '8', '8', 'numbers', 15, 'KEYCODE_8', '0x08', '0x40BF10EF', { shortcutKey: '8' }),
  makeBtn('num_9', 'رقم 9', '9', '9', 'numbers', 16, 'KEYCODE_9', '0x09', '0x40BF906F', { shortcutKey: '9' }),
  makeBtn('num_dash', 'شرطة فرعية', 'Dash / Sub-channel', '-/--', 'numbers', 69, 'KEYCODE_MINUS', '0x0D', '0x40BF30CF'),
  makeBtn('num_0', 'رقم 0', '0', '0', 'numbers', 7, 'KEYCODE_0', '0x00', '0x40BF00FF', { shortcutKey: '0' }),
  makeBtn('num_del', 'حذف رقم', 'Delete / Clear', 'DEL', 'numbers', 67, 'KEYCODE_DEL', '0x0E', '0x40BFB04F', { iconName: 'Delete' }),
];

export const DEFAULT_MACROS: MacroAction[] = [
  {
    id: 'macro_netflix',
    name: 'سهرة نتفليكس',
    description: 'تشغيل التطبيق وضبط وضع الصورة سينما مع رفع الصوت مرتين',
    steps: [
      { buttonId: 'app_netflix', delayAfterMs: 350 },
      { buttonId: 'picture', delayAfterMs: 220 },
      { buttonId: 'vol_up', delayAfterMs: 120 },
      { buttonId: 'vol_up', delayAfterMs: 0 },
    ],
  },
  {
    id: 'macro_news',
    name: 'متابعة الأخبار',
    description: 'العودة للبث المباشر وفتح دليل البرامج وإلغاء الكتم',
    steps: [
      { buttonId: 'input', delayAfterMs: 240 },
      { buttonId: 'sound', delayAfterMs: 220 },
      { buttonId: 'info', delayAfterMs: 0 },
    ],
  },
  {
    id: 'macro_night_off',
    name: 'وضع النوم (30 دقيقة)',
    description: 'خفض الصوت وضبط مؤقت الإيقاف التلقائي للشاشة',
    steps: [
      { buttonId: 'vol_down', delayAfterMs: 120 },
      { buttonId: 'vol_down', delayAfterMs: 120 },
      { buttonId: 'sleep', delayAfterMs: 180 },
      { buttonId: 'sleep', delayAfterMs: 0 },
    ],
  },
];

/**
 * Interactive local simulator TVs shown clearly as simulator devices when
 * running in an isolated cloud preview with no LAN TV reachable.
 */
export const SIMULATOR_TV_DEVICES: TvDevice[] = [
  {
    id: 'sim-sharp-65-living',
    name: 'Sharp AQUOS 65" — غرفة المعيشة',
    model: '4T-C65DL1X · Android TV 11',
    ip: '192.168.1.42',
    port: 6466,
    mac: 'A4:77:33:65:10:01',
    protocol: 'simulator',
    source: 'simulator',
    paired: true,
    requiresPin: false,
    latencyMs: 2,
    lastSeen: new Date().toISOString(),
    capabilities: ['Android TV Remote v2', 'ADB Wi-Fi', 'Sharp IR'],
    osVersion: 'Android TV 11',
  },
  {
    id: 'sim-sharp-65-majlis',
    name: 'Sharp 65" Google TV — المجلس',
    model: '4T-C65FJ1X · Google TV 12',
    ip: '192.168.1.58',
    port: 6466,
    mac: 'A4:77:33:65:20:09',
    protocol: 'simulator',
    source: 'simulator',
    paired: false,
    requiresPin: true,
    latencyMs: 4,
    lastSeen: new Date().toISOString(),
    capabilities: ['Android TV Remote v2', 'DIAL / Cast', 'PIN Pairing'],
    osVersion: 'Google TV 12',
  },
];

export const DEFAULT_BUTTON_MAP: Record<string, RemoteButtonConfig> = Object.fromEntries(
  DEFAULT_SHARP_BUTTONS.map((btn) => [btn.id, btn]),
);
