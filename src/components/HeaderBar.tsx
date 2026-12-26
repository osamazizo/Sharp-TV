import { Radio, Sliders, Tv, Wifi, Zap } from 'lucide-react';
import type { AppView, TvDevice } from '../types/remote';

interface HeaderBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  activeDevice: TvDevice | null;
  customizedCount: number;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; shortLabel: string }> = [
  { id: 'remote', label: 'الريموت', shortLabel: 'الريموت' },
  { id: 'network', label: 'الشبكة والاتصال', shortLabel: 'الشبكة' },
  { id: 'signals', label: 'تعديل الإشارات', shortLabel: 'الإشارات' },
  { id: 'profile', label: 'الماكرو والملف', shortLabel: 'الملف' },
];

export function HeaderBar({
  activeView,
  onChangeView,
  activeDevice,
  customizedCount,
}: HeaderBarProps) {
  const isConnected = Boolean(activeDevice);
  const isSimulator = activeDevice?.source === 'simulator';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0E1014]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between gap-6 px-4 sm:px-6 lg:h-16">
          {/* Zone 1: Single brand wordmark */}
          <button
            type="button"
            onClick={() => onChangeView('remote')}
            className="shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-white transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/70 rounded-md sm:text-lg"
            dir="ltr"
          >
            SHARP <span className="font-normal text-slate-400">AQUOS</span>
          </button>

          {/* Zone 2: 4 clean single-line text nav links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeView(item.id)}
                  className={`relative whitespace-nowrap shrink-0 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/70 rounded-sm ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                  {item.id === 'signals' && customizedCount > 0 ? (
                    <span className="ms-1.5 text-xs tabular-nums text-[#E60012]">
                      ({customizedCount})
                    </span>
                  ) : null}
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#E60012] lg:-bottom-[21px]"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (Wi-Fi TV Picker) */}
          <button
            type="button"
            onClick={() => onChangeView('network')}
            aria-label="اختيار الشاشة والاتصال عبر الواي فاي"
            className="inline-flex min-h-[38px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.1] bg-[#181C22] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-white/[0.2] hover:bg-[#202630] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60012]/70 sm:px-3.5"
          >
            <Wifi
              className={`h-3.5 w-3.5 shrink-0 ${
                !isConnected
                  ? 'text-slate-400'
                  : isSimulator
                    ? 'text-amber-400'
                    : 'text-emerald-400'
              }`}
            />
            <span className="max-w-[130px] truncate sm:max-w-[180px]">
              {activeDevice ? (
                isSimulator ? (
                  <>
                    محاكي <bdi dir="ltr">Sharp 65&quot;</bdi>
                  </>
                ) : (
                  <bdi>{activeDevice.name}</bdi>
                )
              ) : (
                'اختر الشاشة'
              )}
            </span>
          </button>
        </div>
      </header>

      {/* Compact mobile bottom tab bar (fits within 15% sticky height cap) */}
      <nav
        aria-label="شريط التنقل السفلي"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-white/[0.08] bg-[#12151B]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <button
          type="button"
          onClick={() => onChangeView('remote')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeView === 'remote' ? 'text-[#E60012]' : 'text-slate-400'
          }`}
        >
          <Tv className="h-5 w-5" />
          <span>الريموت</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeView('network')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeView === 'network' ? 'text-[#E60012]' : 'text-slate-400'
          }`}
        >
          <Radio className="h-5 w-5" />
          <span>الشبكة</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeView('signals')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeView === 'signals' ? 'text-[#E60012]' : 'text-slate-400'
          }`}
        >
          <Sliders className="h-5 w-5" />
          <span>الإشارات</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeView('profile')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeView === 'profile' ? 'text-[#E60012]' : 'text-slate-400'
          }`}
        >
          <Zap className="h-5 w-5" />
          <span>الملف</span>
        </button>
      </nav>
    </>
  );
}
