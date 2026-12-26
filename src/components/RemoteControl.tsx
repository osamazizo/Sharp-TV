import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  CornerUpLeft,
  Delete,
  FastForward,
  FileText,
  Home,
  Info,
  Languages,
  LayoutGrid,
  List,
  LogIn,
  Maximize2,
  Menu,
  Mic,
  Minus,
  Monitor,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  Power,
  Rewind,
  Settings,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Snowflake,
  Square,
  Subtitles,
  Tv,
  Undo2,
  VolumeX,
} from 'lucide-react';
import type { RemoteButtonConfig } from '../types/remote';

interface RemoteControlProps {
  buttons: RemoteButtonConfig[];
  editMode: boolean;
  isTvPlaying: boolean;
  isTvMuted: boolean;
  isRecording: boolean;
  ledPulseId: number;
  turboRepeatMs: number;
  showSignalCode: boolean;
  showToolbar?: boolean;
  onPress: (button: RemoteButtonConfig) => void;
  onEditButton: (button: RemoteButtonConfig) => void;
  onToggleEditMode: () => void;
}

export function RemoteControl({
  buttons,
  editMode,
  isTvPlaying,
  isTvMuted,
  isRecording,
  ledPulseId,
  turboRepeatMs,
  showSignalCode,
  showToolbar = true,
  onPress,
  onEditButton,
  onToggleEditMode,
}: RemoteControlProps) {
  const map = new Map(buttons.map((b) => [b.id, b]));
  const [pressedId, setPressedId] = useState<string | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const repeatIntervalRef = useRef<number | null>(null);
  const didLongPressRef = useRef(false);

  const stopHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (repeatIntervalRef.current !== null) {
      window.clearInterval(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }
    setPressedId(null);
  };

  useEffect(() => {
    return () => stopHold();
  }, []);

  const getBtn = (id: string) => map.get(id)!;

  const fire = (btn: RemoteButtonConfig) => {
    if (editMode) {
      onEditButton(btn);
      return;
    }
    onPress(btn);
  };

  const makePointerHandlers = (btn: RemoteButtonConfig, repeatable = false) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      didLongPressRef.current = false;
      setPressedId(btn.id);

      if (editMode) return;
      if (repeatable) {
        didLongPressRef.current = true;
        onPress(btn);
        const interval = Math.max(55, Math.min(btn.signal.holdRepeatMs || turboRepeatMs, turboRepeatMs));
        holdTimerRef.current = window.setTimeout(() => {
          repeatIntervalRef.current = window.setInterval(() => {
            onPress(btn);
          }, interval);
        }, 260);
      }
    },
    onPointerUp: () => stopHold(),
    onPointerLeave: () => stopHold(),
    onPointerCancel: () => stopHold(),
    onClick: () => {
      if (didLongPressRef.current && !editMode) {
        didLongPressRef.current = false;
        return;
      }
      fire(btn);
    },
  });

  const editRingClass = editMode
    ? 'ring-1 ring-amber-400/65 hover:ring-amber-300'
    : '';

  const customizedDot = (btn: RemoteButtonConfig) =>
    btn.isCustomized ? (
      <span
        aria-label="إشارة معدّلة"
        className="absolute top-1 end-1 h-1.5 w-1.5 rounded-full bg-amber-400"
      />
    ) : null;

  const renderKey = (
    id: string,
    icon: React.ReactNode,
    className = '',
    repeatable = false,
    showLabel = true,
    customLabel?: string,
  ) => {
    const btn = getBtn(id);
    if (!btn) return null;
    return (
      <button
        type="button"
        data-button-id={btn.id}
        data-pressed={pressedId === btn.id ? 'true' : undefined}
        aria-label={editMode ? `تعديل إشارة ${btn.labelAr}` : btn.labelAr}
        title={
          editMode
            ? `اضغط لتعديل إشارة ${btn.labelAr}`
            : `${btn.labelAr} · ${btn.signal.androidKeyName} (${btn.signal.androidKeyCode})`
        }
        className={`remote-key relative flex min-h-[40px] flex-col items-center justify-center rounded-xl px-1.5 py-1.5 text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/80 ${editRingClass} ${className}`}
        {...makePointerHandlers(btn, repeatable)}
      >
        {customizedDot(btn)}
        {icon}
        {showLabel ? (
          <span className="mt-0.5 text-[10px] font-medium leading-none tracking-tight text-slate-300">
            {customLabel ?? btn.shortLabel}
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[356px]">
      {/* Mode toolbar above remote body */}
      {showToolbar ? (
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-medium text-slate-400">
            {editMode ? 'اضغط أي زر لتعديل إشارته' : <>وحدة تحكم كاملة · <bdi dir="ltr">Sharp 65&quot;</bdi></>}
          </span>
          <button
            type="button"
            onClick={onToggleEditMode}
            aria-pressed={editMode}
            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/70 ${
              editMode
                ? 'bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/40'
                : 'bg-[#181C22] text-slate-300 hover:bg-[#222832] hover:text-white ring-1 ring-white/[0.08]'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{editMode ? 'إنهاء التعديل' : 'تعديل الإشارات'}</span>
          </button>
        </div>
      ) : null}

      {/* Physical Remote Chassis */}
      <section
        aria-label="ريموت شاشة شارب 65 بوصة أندرويد"
        dir="ltr"
        className="remote-chassis relative rounded-[30px] border border-white/[0.09] px-4 pb-5 pt-4 select-none"
      >
        {/* Top IR Transmitter LED & Brand Engraving */}
        <div className="mb-4 flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span
              key={ledPulseId}
              aria-hidden="true"
              className={`h-2 w-2 rounded-full bg-[#E60012] ${
                ledPulseId > 0 ? 'ir-led-flash' : 'opacity-25'
              }`}
            />
            <span className="font-mono text-[10px] tracking-[0.18em] text-slate-500">
              IR / BT
            </span>
          </div>
          <span className="text-[11px] font-bold tracking-[0.26em] text-slate-300/90">
            SHARP
          </span>
        </div>

        {/* Row 1: Power, Input, Sleep, Settings */}
        <div className="mb-3 grid grid-cols-4 gap-2">
          {(() => {
            const pwr = getBtn('power');
            return (
              <button
                type="button"
                data-button-id="power"
                data-pressed={pressedId === 'power' ? 'true' : undefined}
                aria-label={editMode ? 'تعديل إشارة تشغيل / إيقاف' : 'تشغيل / إيقاف الشاشة'}
                title={editMode ? 'تعديل إشارة الطاقة' : 'تشغيل / إيقاف (P)'}
                className={`remote-key remote-key-power relative flex min-h-[46px] flex-col items-center justify-center rounded-2xl text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${editRingClass}`}
                {...makePointerHandlers(pwr)}
              >
                {customizedDot(pwr)}
                <Power className="h-5 w-5" />
              </button>
            );
          })()}
          {renderKey('input', <LogIn className="h-4 w-4 text-slate-100" />, 'min-h-[46px] rounded-2xl')}
          {renderKey('sleep', <Moon className="h-4 w-4 text-slate-100" />, 'min-h-[46px] rounded-2xl')}
          {renderKey('settings', <Settings className="h-4 w-4 text-slate-100" />, 'min-h-[46px] rounded-2xl')}
        </div>

        {/* Row 2 & 3: Utility TV Functions */}
        <div className="mb-3.5 grid grid-cols-4 gap-1.5">
          {renderKey('picture', <Monitor className="h-3.5 w-3.5" />, 'min-h-[38px] rounded-lg')}
          {renderKey('sound', <SlidersHorizontal className="h-3.5 w-3.5" />, 'min-h-[38px] rounded-lg')}
          {renderKey('aspect', <Maximize2 className="h-3.5 w-3.5" />, 'min-h-[38px] rounded-lg')}
          {renderKey('subtitle', <Subtitles className="h-3.5 w-3.5" />, 'min-h-[38px] rounded-lg')}
          {renderKey('audio', <Languages className="h-3.5 w-3.5" />, 'min-h-[38px] rounded-lg')}
          {renderKey('epg', <Tv className="h-3.5 w-3.5" />, 'min-h-[38px] rounded-lg')}
          {renderKey('text', <FileText className="h-3.5 w-3.5" />, 'min-h-[38px] rounded-lg')}
          {renderKey('freeze', <Snowflake className="h-3.5 w-3.5" />, 'min-h-[38px] rounded-lg')}
        </div>

        {/* Navigation Cluster (Back / Home / Info + D-Pad + Menu / Voice / PrevCh) */}
        <div className="mb-3.5 rounded-[24px] border border-white/[0.06] bg-black/20 p-2.5">
          <div className="mb-2 grid grid-cols-3 gap-2">
            {renderKey('back', <Undo2 className="h-4 w-4" />, 'min-h-[40px]')}
            {renderKey('home', <Home className="h-4 w-4 text-white" />, 'min-h-[40px]')}
            {renderKey('info', <Info className="h-4 w-4" />, 'min-h-[40px]')}
          </div>

          {/* Authentic Circular D-Pad */}
          <div className="relative mx-auto my-2 flex h-[168px] w-[168px] items-center justify-center overflow-hidden rounded-full border border-white/[0.09] bg-[radial-gradient(circle_at_50%_30%,#2B323E_0%,#1D222B_62%,#161A22_100%)]">
            {(() => {
              const up = getBtn('dpad_up');
              const down = getBtn('dpad_down');
              const left = getBtn('dpad_left');
              const right = getBtn('dpad_right');
              const ok = getBtn('dpad_ok');
              return (
                <>
                  <button
                    type="button"
                    data-button-id="dpad_up"
                    data-pressed={pressedId === 'dpad_up' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة أعلى' : 'أعلى'}
                    className={`absolute top-1.5 flex h-11 w-14 items-center justify-center rounded-t-2xl text-slate-200 transition-transform hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(up, true)}
                  >
                    <ChevronUp className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    data-button-id="dpad_down"
                    data-pressed={pressedId === 'dpad_down' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة أسفل' : 'أسفل'}
                    className={`absolute bottom-1.5 flex h-11 w-14 items-center justify-center rounded-b-2xl text-slate-200 transition-transform hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(down, true)}
                  >
                    <ChevronDown className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    data-button-id="dpad_left"
                    data-pressed={pressedId === 'dpad_left' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة يسار' : 'يسار'}
                    className={`absolute left-1.5 flex h-14 w-11 items-center justify-center rounded-l-2xl text-slate-200 transition-transform hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(left, true)}
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    data-button-id="dpad_right"
                    data-pressed={pressedId === 'dpad_right' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة يمين' : 'يمين'}
                    className={`absolute right-1.5 flex h-14 w-11 items-center justify-center rounded-r-2xl text-slate-200 transition-transform hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(right, true)}
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    data-button-id="dpad_ok"
                    data-pressed={pressedId === 'dpad_ok' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة موافق OK' : 'موافق OK'}
                    className={`remote-key remote-key-ok relative flex h-[66px] w-[66px] items-center justify-center rounded-full border border-white/[0.12] text-sm font-bold tracking-wider text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(ok)}
                  >
                    {customizedDot(ok)}
                    OK
                  </button>
                </>
              );
            })()}
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2">
            {renderKey('menu', <Menu className="h-4 w-4" />, 'min-h-[40px]')}
            {renderKey(
              'voice',
              <Mic className="h-4 w-4 text-sky-300" />,
              'min-h-[40px]',
            )}
            {renderKey('prev_ch', <CornerUpLeft className="h-4 w-4" />, 'min-h-[40px]')}
          </div>
        </div>

        {/* Volume & Channel Rockers with Mute / List Center */}
        <div className="mb-3.5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-1">
          {/* Volume Rocker */}
          <div className="remote-rocker flex flex-col overflow-hidden rounded-2xl border border-white/[0.08]">
            {(() => {
              const vUp = getBtn('vol_up');
              const vDown = getBtn('vol_down');
              return (
                <>
                  <button
                    type="button"
                    data-button-id="vol_up"
                    data-pressed={pressedId === 'vol_up' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة رفع الصوت' : 'رفع الصوت'}
                    className={`relative flex min-h-[50px] items-center justify-center text-slate-100 transition-colors hover:bg-white/[0.05] active:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(vUp, true)}
                  >
                    {customizedDot(vUp)}
                    <Plus className="h-5 w-5" />
                  </button>
                  <div className="py-1 text-center text-[10px] font-semibold tracking-widest text-slate-400">
                    VOL
                  </div>
                  <button
                    type="button"
                    data-button-id="vol_down"
                    data-pressed={pressedId === 'vol_down' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة خفض الصوت' : 'خفض الصوت'}
                    className={`relative flex min-h-[50px] items-center justify-center text-slate-100 transition-colors hover:bg-white/[0.05] active:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(vDown, true)}
                  >
                    {customizedDot(vDown)}
                    <Minus className="h-5 w-5" />
                  </button>
                </>
              );
            })()}
          </div>

          {/* Center Mute & Channel List */}
          <div className="flex flex-col gap-2.5">
            {renderKey(
              'mute',
              <VolumeX className={`h-4 w-4 ${isTvMuted ? 'text-[#E60012]' : 'text-slate-100'}`} />,
              'min-h-[48px] w-[58px] rounded-full',
              false,
              true,
            )}
            {renderKey(
              'ch_list',
              <List className="h-4 w-4 text-slate-100" />,
              'min-h-[48px] w-[58px] rounded-full',
              false,
              true,
            )}
          </div>

          {/* Channel Rocker */}
          <div className="remote-rocker flex flex-col overflow-hidden rounded-2xl border border-white/[0.08]">
            {(() => {
              const cUp = getBtn('ch_up');
              const cDown = getBtn('ch_down');
              return (
                <>
                  <button
                    type="button"
                    data-button-id="ch_up"
                    data-pressed={pressedId === 'ch_up' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة القناة التالية' : 'القناة التالية'}
                    className={`relative flex min-h-[50px] items-center justify-center text-slate-100 transition-colors hover:bg-white/[0.05] active:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(cUp, true)}
                  >
                    {customizedDot(cUp)}
                    <ChevronUp className="h-5 w-5" />
                  </button>
                  <div className="py-1 text-center text-[10px] font-semibold tracking-widest text-slate-400">
                    CH
                  </div>
                  <button
                    type="button"
                    data-button-id="ch_down"
                    data-pressed={pressedId === 'ch_down' ? 'true' : undefined}
                    aria-label={editMode ? 'تعديل إشارة القناة السابقة' : 'القناة السابقة'}
                    className={`relative flex min-h-[50px] items-center justify-center text-slate-100 transition-colors hover:bg-white/[0.05] active:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                    {...makePointerHandlers(cDown, true)}
                  >
                    {customizedDot(cDown)}
                    <ChevronDown className="h-5 w-5" />
                  </button>
                </>
              );
            })()}
          </div>
        </div>

        {/* Dedicated App Launchers */}
        <div className="mb-3 grid grid-cols-4 gap-1.5">
          {renderKey(
            'app_netflix',
            <span className="text-[11px] font-bold tracking-tight text-[#E50914]">NETFLIX</span>,
            'min-h-[38px] rounded-lg',
            false,
            false,
          )}
          {renderKey(
            'app_youtube',
            <span className="text-[11px] font-bold tracking-tight text-slate-100">
              You<span className="text-[#FF3030]">Tube</span>
            </span>,
            'min-h-[38px] rounded-lg',
            false,
            false,
          )}
          {renderKey(
            'app_prime',
            <span className="text-[11px] font-bold tracking-tight text-sky-300">prime</span>,
            'min-h-[38px] rounded-lg',
            false,
            false,
          )}
          {renderKey(
            'app_apps',
            <LayoutGrid className="h-3.5 w-3.5 text-slate-100" />,
            'min-h-[38px] rounded-lg',
            false,
            true,
          )}
        </div>

        {/* Media Transport Row */}
        <div className="mb-2.5 grid grid-cols-7 gap-1">
          {renderKey('media_prev', <SkipBack className="h-3.5 w-3.5" />, 'min-h-[36px] rounded-lg px-0', false, false)}
          {renderKey('media_rew', <Rewind className="h-3.5 w-3.5" />, 'min-h-[36px] rounded-lg px-0', false, false)}
          {renderKey(
            'media_play_pause',
            isTvPlaying ? <Pause className="h-3.5 w-3.5 text-white" /> : <Play className="h-3.5 w-3.5 text-white" />,
            'min-h-[36px] rounded-lg px-0',
            false,
            false,
          )}
          {renderKey('media_stop', <Square className="h-3 w-3" />, 'min-h-[36px] rounded-lg px-0', false, false)}
          {renderKey('media_ff', <FastForward className="h-3.5 w-3.5" />, 'min-h-[36px] rounded-lg px-0', false, false)}
          {renderKey('media_next', <SkipForward className="h-3.5 w-3.5" />, 'min-h-[36px] rounded-lg px-0', false, false)}
          {renderKey(
            'media_rec',
            <Circle
              className={`h-3 w-3 ${isRecording ? 'fill-[#E60012] text-[#E60012]' : 'fill-rose-500/80 text-rose-500'}`}
            />,
            'min-h-[36px] rounded-lg px-0',
            false,
            false,
          )}
        </div>

        {/* 4 Color Keys */}
        <div className="mb-3 grid grid-cols-4 gap-2">
          {[
            { id: 'color_red', dot: 'bg-red-500' },
            { id: 'color_green', dot: 'bg-emerald-500' },
            { id: 'color_yellow', dot: 'bg-amber-400' },
            { id: 'color_blue', dot: 'bg-sky-500' },
          ].map(({ id, dot }) => {
            const btn = getBtn(id);
            return (
              <button
                key={id}
                type="button"
                data-button-id={id}
                aria-label={editMode ? `تعديل إشارة زر ${btn.labelAr}` : `زر ${btn.labelAr}`}
                className={`remote-key relative flex min-h-[28px] items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${editRingClass}`}
                {...makePointerHandlers(btn)}
              >
                {customizedDot(btn)}
                <span className={`h-1.5 w-7 rounded-full ${dot}`} />
              </button>
            );
          })}
        </div>

        {/* Numeric Keypad 1-9, Dash, 0, Delete */}
        <div className="grid grid-cols-3 gap-1.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => {
            const btn = getBtn(`num_${digit}`);
            return (
              <button
                key={digit}
                type="button"
                data-button-id={btn.id}
                data-pressed={pressedId === btn.id ? 'true' : undefined}
                aria-label={editMode ? `تعديل إشارة رقم ${digit}` : `رقم ${digit}`}
                className={`remote-key relative flex min-h-[40px] items-center justify-center rounded-xl font-mono text-base font-medium tabular-nums text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                {...makePointerHandlers(btn)}
              >
                {customizedDot(btn)}
                {digit}
              </button>
            );
          })}
          {renderKey(
            'num_dash',
            <span className="font-mono text-xs font-medium text-slate-300">-/--</span>,
            'min-h-[40px] rounded-xl',
            false,
            false,
          )}
          {(() => {
            const btn0 = getBtn('num_0');
            return (
              <button
                type="button"
                data-button-id="num_0"
                aria-label={editMode ? 'تعديل إشارة رقم 0' : 'رقم 0'}
                className={`remote-key relative flex min-h-[40px] items-center justify-center rounded-xl font-mono text-base font-medium tabular-nums text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/80 ${editRingClass}`}
                {...makePointerHandlers(btn0)}
              >
                {customizedDot(btn0)}
                0
              </button>
            );
          })()}
          {renderKey('num_del', <Delete className="h-4 w-4 text-slate-300" />, 'min-h-[40px] rounded-xl', false, false)}
        </div>

        {/* Tiny hardware footer legend */}
        {showSignalCode ? (
          <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[10px] font-mono text-slate-500">
            <span>RC-SHP65-A1</span>
            <span>{buttons.filter((b) => b.isCustomized).length} CUSTOM</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
