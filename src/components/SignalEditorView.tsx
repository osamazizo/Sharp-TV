import { useMemo, useState } from 'react';
import { Pencil, RotateCcw, Search, Send } from 'lucide-react';
import { CATEGORY_LABELS, PROTOCOL_LABELS } from '../data/sharpButtons';
import type {
  ButtonCategory,
  RemoteButtonConfig,
  SignalProtocol,
} from '../types/remote';
import { formatSignalPreview } from '../utils/remoteEngine';

interface SignalEditorViewProps {
  buttons: RemoteButtonConfig[];
  onEditButton: (button: RemoteButtonConfig) => void;
  onTestFire: (button: RemoteButtonConfig) => void;
  onResetAll: () => void;
  onBulkProtocol: (protocol: SignalProtocol) => void;
}

const CATEGORIES: Array<ButtonCategory | 'all'> = [
  'all',
  'power',
  'navigation',
  'volume_channel',
  'utility',
  'apps',
  'media',
  'colors',
  'numbers',
];

export function SignalEditorView({
  buttons,
  onEditButton,
  onTestFire,
  onResetAll,
  onBulkProtocol,
}: SignalEditorViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ButtonCategory | 'all'>('all');
  const [bulkProto, setBulkProto] = useState<SignalProtocol>('android_tv');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return buttons.filter((btn) => {
      if (category !== 'all' && btn.category !== category) return false;
      if (!q) return true;
      return (
        btn.labelAr.toLowerCase().includes(q) ||
        btn.labelEn.toLowerCase().includes(q) ||
        btn.signal.androidKeyName.toLowerCase().includes(q) ||
        String(btn.signal.androidKeyCode).includes(q) ||
        btn.signal.irNecHex.toLowerCase().includes(q) ||
        btn.signal.irSharpCommand.toLowerCase().includes(q)
      );
    });
  }, [buttons, query, category]);

  const customizedCount = buttons.filter((b) => b.isCustomized).length;

  return (
    <div className="mx-auto max-w-[1120px] space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            معايرة وتعديل إشارات الأزرار
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            عدّل كود Android KeyCode أو إشارة Sharp IR / NEC Hex أو رابط HTTP وسرعة التكرار لكل زر ({customizedCount} زر معدّل من أصل {buttons.length}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="تطبيق بروتوكول على كل الأزرار"
            value={bulkProto}
            onChange={(e) => setBulkProto(e.target.value as SignalProtocol)}
            className="min-h-[38px] rounded-lg border border-white/[0.1] bg-[#14181F] px-3 py-1.5 text-xs text-slate-200 focus:border-[#E60012] focus:outline-none"
          >
            {(Object.keys(PROTOCOL_LABELS) as SignalProtocol[]).map((proto) => (
              <option key={proto} value={proto}>
                {PROTOCOL_LABELS[proto]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onBulkProtocol(bulkProto)}
            className="min-h-[38px] whitespace-nowrap rounded-lg border border-white/[0.12] bg-[#1C212A] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-[#252C38]"
          >
            تطبيق على الكل
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم الزر أو الكود أو Hex..."
            aria-label="بحث في الأزرار والإشارات"
            className="w-full rounded-lg border border-white/[0.1] bg-[#14181F] py-2 pe-3 ps-9 text-sm text-white placeholder:text-slate-500 focus:border-[#E60012] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#0E1014]'
                    : 'bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Clean Single-Elevation Data Table */}
      <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#12161C]">
        <table className="w-full min-w-[680px] border-collapse text-right text-sm">
          <thead>
            <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
              <th className="px-4 py-3 font-medium">الزر</th>
              <th className="px-4 py-3 font-medium">البروتوكول</th>
              <th className="px-4 py-3 font-medium">الإشارة الفعلية</th>
              <th className="px-4 py-3 font-medium">التكرار / التأخير</th>
              <th className="px-4 py-3 font-medium text-left">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                  لا توجد أزرار مطابقة لنتيجة البحث.
                </td>
              </tr>
            ) : (
              filtered.map((btn) => (
                <tr
                  key={btn.id}
                  className="transition-colors hover:bg-white/[0.025]"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white">{btn.labelAr}</span>
                      {btn.isCustomized ? (
                        <span className="text-[11px] font-medium text-amber-400">معدّل</span>
                      ) : null}
                    </div>
                    <div className="text-xs text-slate-500" dir="ltr">
                      {btn.labelEn}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">
                    {PROTOCOL_LABELS[btn.signal.protocol]}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-200" dir="ltr">
                    {formatSignalPreview(btn)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-400" dir="ltr">
                    ×{btn.signal.repeatCount} · {btn.signal.holdRepeatMs}ms · +{btn.signal.delayMs}ms
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onTestFire(btn)}
                        aria-label={`اختبار إشارة ${btn.labelAr}`}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1 text-xs text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <Send className="h-3 w-3" />
                        <span>اختبار</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditButton(btn)}
                        aria-label={`تعديل ${btn.labelAr}`}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-white/[0.08] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#E60012]"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>تعديل</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
