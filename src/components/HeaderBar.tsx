import { Radio, Sliders, Tv, Wifi } from 'lucide-react';
import type { AppView } from '../types/remote';
import type { TransmitMode } from '../utils/irEncoder';

interface HeaderBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  transmitMode: TransmitMode;
  activeTvName: string;
  customizedCount: number;
}

export function HeaderBar({
  activeView,
  onChangeView,
  transmitMode,
  activeTvName,
  customizedCount,
}: HeaderBarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0E1014]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-6 px-4 sm:px-6">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => onChangeView('remote')}
            className="shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-white transition-opacity hover:opacity-85 sm:text-lg"
            dir="ltr"
          >
            SHARP <span className="font-normal text-slate-400">AQUOS</span>
          </button>

          {/* Zone 2: Exactly 2 main pages */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden sm:flex items-center gap-8 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => onChangeView('remote')}
              className={`relative whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeView === 'remote'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              الريموت
              {activeView === 'remote' ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#E60012]"
                />
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => onChangeView('settings')}
              className={`relative whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeView === 'settings'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              الأزرار والإعدادات
              {customizedCount > 0 ? (
                <span className="ms-1.5 text-xs tabular-nums text-[#E60012]">
                  ({customizedCount})
                </span>
              ) : null}
              {activeView === 'settings' ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#E60012]"
                />
              ) : null}
            </button>
          </nav>

          {/* Zone 3: Active transmission indicator */}
          <div className="flex shrink-0 items-center gap-2 text-xs text-slate-300">
            {transmitMode === 'ir' ? (
              <>
                <Radio className="h-3.5 w-3.5 text-[#E60012]" />
                <span className="whitespace-nowrap">مستشعر IR</span>
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span className="max-w-[140px] truncate sm:max-w-[200px]">
                  <bdi>{activeTvName}</bdi>
                </span>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Compact 2-tab mobile bottom nav */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t border-white/[0.08] bg-[#12151B]/95 backdrop-blur-md pb-safe sm:hidden"
      >
        <button
          type="button"
          onClick={() => onChangeView('remote')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-xs font-medium ${
            activeView === 'remote' ? 'text-[#E60012]' : 'text-slate-400'
          }`}
        >
          <Tv className="h-5 w-5" />
          <span>الريموت</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeView('settings')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-xs font-medium ${
            activeView === 'settings' ? 'text-[#E60012]' : 'text-slate-400'
          }`}
        >
          <Sliders className="h-5 w-5" />
          <span>الأزرار والإعدادات</span>
        </button>
      </nav>
    </>
  );
}
