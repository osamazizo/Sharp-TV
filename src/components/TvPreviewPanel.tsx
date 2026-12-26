import {
  Mic,
  Pencil,
  Power,
  Subtitles,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { PROTOCOL_LABELS } from '../data/sharpButtons';
import type {
  CommandLogEntry,
  RemoteButtonConfig,
  TvDevice,
  TvState,
} from '../types/remote';

interface TvPreviewPanelProps {
  tvState: TvState;
  activeDevice: TvDevice | null;
  logs: CommandLogEntry[];
  buttons: RemoteButtonConfig[];
  onEditButton: (button: RemoteButtonConfig) => void;
  onOpenNetwork: () => void;
  onClearLogs: () => void;
}

export function TvPreviewPanel({
  tvState,
  activeDevice,
  logs,
  buttons,
  onEditButton,
  onOpenNetwork,
  onClearLogs,
}: TvPreviewPanelProps) {
  const buttonMap = new Map(buttons.map((b) => [b.id, b]));
  const isSimulator = !activeDevice || activeDevice.source === 'simulator';

  return (
    <div className="flex flex-col gap-6">
      {/* Live 16:9 Sharp 65" Screen Monitor */}
      <section aria-label="حالة شاشة شارب 65 بوصة">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-slate-200">
              <bdi>{activeDevice ? activeDevice.name : 'محاكي شاشة شارب 65"'}</bdi>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isSimulator ? (
                'محاكي تفاعلي'
              ) : (
                <>
                  واي فاي <bdi dir="ltr" className="font-mono">{activeDevice.ip}</bdi>
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenNetwork}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/70 rounded-sm"
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>تغيير الشاشة</span>
          </button>
        </div>

        {/* TV Bezel */}
        <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#07090C] p-2 shadow-xl">
          <div
            className={`relative aspect-video w-full overflow-hidden rounded-xl transition-colors duration-200 ${
              tvState.power
                ? 'bg-[radial-gradient(circle_at_30%_25%,#1E293B_0%,#0C1018_60%,#07090C_100%)]'
                : 'bg-[#050608]'
            }`}
          >
            {!tvState.power ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-500">
                <Power className="h-8 w-8 text-slate-700" />
                <p className="text-sm font-medium">الشاشة في وضع الاستعداد</p>
                <p className="text-xs text-slate-600">اضغط زر الطاقة لتشغيل شاشة شارب</p>
              </div>
            ) : (
              <div className="flex h-full flex-col justify-between p-4 sm:p-6">
                {/* Top OSD strip */}
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-400">
                      {tvState.inputSource} · {tvState.pictureMode} · {tvState.soundMode}
                    </p>
                    <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      {tvState.activeApp}
                    </h2>
                  </div>
                  <div className="text-left" dir="ltr">
                    <div className="font-mono text-2xl font-semibold tabular-nums text-white sm:text-3xl">
                      CH {String(tvState.digitBuffer || tvState.channel).padStart(2, '0')}
                    </div>
                    <p className="text-[11px] text-slate-400">{tvState.aspectRatio}</p>
                  </div>
                </div>

                {/* Contextual overlays when active */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {tvState.voiceListening ? (
                    <div className="inline-flex items-center gap-2 rounded-lg bg-sky-500/20 px-3 py-1.5 text-sky-200 ring-1 ring-sky-400/40">
                      <Mic className="h-3.5 w-3.5" />
                      <span>مساعد جوجل يستمع الآن...</span>
                    </div>
                  ) : null}
                  {tvState.menuOpen ? (
                    <div className="rounded-lg bg-black/55 px-3 py-1.5 text-slate-200 ring-1 ring-white/15">
                      القائمة السريعة مفتوحة
                    </div>
                  ) : null}
                  {tvState.settingsOpen ? (
                    <div className="rounded-lg bg-black/55 px-3 py-1.5 text-slate-200 ring-1 ring-white/15">
                      إعدادات Android TV
                    </div>
                  ) : null}
                  {tvState.epgOpen ? (
                    <div className="rounded-lg bg-black/55 px-3 py-1.5 text-slate-200 ring-1 ring-white/15">
                      دليل البرامج الإلكتروني (EPG)
                    </div>
                  ) : null}
                  {tvState.chListOpen ? (
                    <div className="rounded-lg bg-black/55 px-3 py-1.5 text-slate-200 ring-1 ring-white/15">
                      قائمة القنوات
                    </div>
                  ) : null}
                  {tvState.teletextOpen ? (
                    <div className="rounded-lg bg-black/55 px-3 py-1.5 text-slate-200 ring-1 ring-white/15">
                      تيلي تكست
                    </div>
                  ) : null}
                  {tvState.subtitleEnabled ? (
                    <div className="inline-flex items-center gap-1.5 text-slate-200">
                      <Subtitles className="h-3.5 w-3.5" />
                      <span>الترجمة مفعلة ({tvState.audioTrack})</span>
                    </div>
                  ) : null}
                  {tvState.isFrozen ? (
                    <div className="text-sky-300">الصورة مجمّدة</div>
                  ) : null}
                  {tvState.isRecording ? (
                    <div className="text-[#FF4D4D]">جاري التسجيل PVR</div>
                  ) : null}
                  {tvState.sleepMinutes > 0 ? (
                    <div className="text-amber-300 tabular-nums">
                      إغلاق بعد {tvState.sleepMinutes} د
                    </div>
                  ) : null}
                </div>

                {/* Bottom Volume Bar & Last Signal OSD */}
                <div className="flex items-end justify-between gap-4 border-t border-white/[0.08] pt-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {tvState.muted ? (
                      <VolumeX className="h-4 w-4 shrink-0 text-[#E60012]" />
                    ) : (
                      <Volume2 className="h-4 w-4 shrink-0 text-slate-300" />
                    )}
                    <div className="h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full transition-all duration-100 ${
                          tvState.muted ? 'bg-[#E60012]/60' : 'bg-white'
                        }`}
                        style={{ width: `${tvState.muted ? 0 : tvState.volume}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-300">
                      {tvState.muted ? 'كتم' : `${tvState.volume}%`}
                    </span>
                  </div>

                  <div className="shrink-0 text-left" dir="ltr">
                    <div className="font-mono text-[11px] text-slate-300">
                      {tvState.lastSignalCode}
                    </div>
                    <div className="text-[11px] tabular-nums text-slate-500">
                      {tvState.lastResponseMs} ms
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          {/* Stand & Power Indicator Bar */}
          <div className="mt-2 flex items-center justify-between px-2">
            <span className="text-[10px] font-semibold tracking-[0.2em] text-slate-500" dir="ltr">
              SHARP AQUOS 4K · 65&quot;
            </span>
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                tvState.power ? 'bg-slate-200' : 'bg-[#E60012]/80'
              }`}
            />
          </div>
        </div>
      </section>

      {/* Clean unboxed summary stats strip */}
      <div className="grid grid-cols-3 divide-x divide-x-reverse divide-white/[0.08] border-y border-white/[0.08] py-3.5 text-center sm:px-2">
        <div className="px-2">
          <div className="text-xs text-slate-400">آخر أمر</div>
          <div className="mt-1 truncate text-sm font-semibold text-white">
            {tvState.lastActionLabel}
          </div>
        </div>
        <div className="px-3">
          <div className="text-xs text-slate-400">زمن الاستجابة</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
            <bdi dir="ltr">{tvState.lastResponseMs} ms</bdi>
          </div>
        </div>
        <div className="px-3">
          <div className="text-xs text-slate-400">أزرار معدّلة</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-white">
            <bdi dir="ltr">
              {buttons.filter((b) => b.isCustomized).length} / {buttons.length}
            </bdi>
          </div>
        </div>
      </div>

      {/* Recent Command History */}
      <section aria-label="سجل الأوامر الأخيرة">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">آخر الإشارات المرسلة</h3>
          {logs.length > 0 ? (
            <button
              type="button"
              onClick={onClearLogs}
              className="text-xs text-slate-400 transition-colors hover:text-slate-200"
            >
              مسح السجل
            </button>
          ) : null}
        </div>

        {logs.length === 0 ? (
          <div className="border-t border-white/[0.06] py-6 text-center text-xs text-slate-500">
            اضغط أي زر على الريموت أو استخدم لوحة المفاتيح لعرض الإشارة وزمن الاستجابة هنا.
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {logs.slice(0, 6).map((entry) => {
              const btn = buttonMap.get(entry.buttonId);
              return (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-100">{entry.labelAr}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{PROTOCOL_LABELS[entry.protocol]}</span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500" dir="ltr">
                      {entry.payload}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      dir="ltr"
                      className={`font-mono tabular-nums ${
                        entry.status === 'error'
                          ? 'text-rose-400'
                          : entry.status === 'sent'
                            ? 'text-emerald-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {entry.responseMs}ms
                    </span>
                    {btn ? (
                      <button
                        type="button"
                        onClick={() => onEditButton(btn)}
                        aria-label={`تعديل إشارة ${entry.labelAr}`}
                        className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
