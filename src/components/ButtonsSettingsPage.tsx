import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Pencil,
  RotateCcw,
  Search,
  Send,
  Smartphone,
  Upload,
} from 'lucide-react';
import { CATEGORY_LABELS, PROTOCOL_LABELS } from '../data/sharpButtons';
import type {
  ButtonCategory,
  ButtonSignalConfig,
  RemoteButtonConfig,
  ResponseSettings,
  SignalProtocol,
} from '../types/remote';
import { formatSignalPreview } from '../utils/remoteEngine';

interface ButtonsSettingsPageProps {
  buttons: RemoteButtonConfig[];
  settings: ResponseSettings;
  onQuickUpdateSignal: (id: string, patch: Partial<ButtonSignalConfig>) => void;
  onOpenFullEditor: (button: RemoteButtonConfig) => void;
  onResetSingle: (id: string) => void;
  onResetAll: () => void;
  onTestFire: (button: RemoteButtonConfig) => void;
  onBulkProtocol: (protocol: SignalProtocol) => void;
  onUpdateSettings: (patch: Partial<ResponseSettings>) => void;
  onExportProfile: () => void;
  onImportProfile: (raw: string) => void;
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

const PROTOCOLS: SignalProtocol[] = [
  'android_tv',
  'adb_tcp',
  'ir_sharp',
  'ir_nec',
  'http',
  'ws',
];

export function ButtonsSettingsPage({
  buttons,
  settings,
  onQuickUpdateSignal,
  onOpenFullEditor,
  onResetSingle,
  onResetAll,
  onTestFire,
  onBulkProtocol,
  onUpdateSettings,
  onExportProfile,
  onImportProfile,
}: ButtonsSettingsPageProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ButtonCategory | 'all'>('all');
  const [bulkProto, setBulkProto] = useState<SignalProtocol>('android_tv');
  const [savedId, setSavedId] = useState<string | null>(null);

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
        btn.signal.irSharpCommand.toLowerCase().includes(q) ||
        btn.signal.irNecHex.toLowerCase().includes(q)
      );
    });
  }, [buttons, query, category]);

  const customizedCount = buttons.filter((b) => b.isCustomized).length;

  const flashSaved = (id: string) => {
    setSavedId(id);
    window.setTimeout(() => setSavedId((cur) => (cur === id ? null : cur)), 900);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onImportProfile(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-6">
      {/* Page Title & Bulk Actions */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            الأزرار والإعدادات
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            كل زر من أزرار الريموت بجانبه إعدادات الإشارة والتعديل المباشر ({customizedCount} معدّل من {buttons.length}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="بروتوكول جماعي لكل الأزرار"
            value={bulkProto}
            onChange={(e) => setBulkProto(e.target.value as SignalProtocol)}
            className="min-h-[38px] rounded-lg border border-white/[0.1] bg-[#14181F] px-3 text-xs text-slate-200 focus:border-[#E60012] focus:outline-none"
          >
            {PROTOCOLS.map((p) => (
              <option key={p} value={p}>
                {PROTOCOL_LABELS[p]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onBulkProtocol(bulkProto)}
            className="min-h-[38px] rounded-lg border border-white/[0.12] bg-[#1B2029] px-3 text-xs font-medium text-white hover:bg-[#252C38]"
          >
            تطبيق على الكل
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 text-xs font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
        </div>
      </div>

      {/* Search & Category Tabs */}
      <div className="flex flex-col gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم الزر أو الكود أو Hex..."
            aria-label="بحث في الأزرار"
            className="w-full rounded-lg border border-white/[0.1] bg-[#14181F] py-2 pe-3 ps-9 text-sm text-white placeholder:text-slate-500 focus:border-[#E60012] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                category === cat
                  ? 'bg-white text-[#0E1014]'
                  : 'bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Every Button + Inline Settings & Edit Controls Right Next to It */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] py-10 text-center text-xs text-slate-500">
            لا توجد أزرار مطابقة للبحث.
          </div>
        ) : (
          filtered.map((btn) => (
            <div
              key={btn.id}
              className={`flex flex-col gap-3 rounded-xl border p-3.5 transition-colors lg:flex-row lg:items-center lg:justify-between ${
                btn.isCustomized
                  ? 'border-amber-400/35 bg-[#181716]'
                  : 'border-white/[0.08] bg-[#14181F]'
              }`}
            >
              {/* Button Identity */}
              <div className="flex min-w-0 items-center justify-between gap-2 lg:block lg:w-[270px] lg:shrink-0">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">{btn.labelAr}</span>
                    {savedId === btn.id ? (
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-400">
                        <Check className="h-3 w-3" />
                        حُفظ
                      </span>
                    ) : btn.isCustomized ? (
                      <span className="text-[11px] font-medium text-amber-400">معدّل</span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500" dir="ltr">
                    {btn.labelEn} · {formatSignalPreview(btn)}
                  </div>
                </div>
              </div>

              {/* Inline Settings Next to Button */}
              <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4 lg:max-w-[560px]">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">البروتوكول</span>
                  <select
                    aria-label={`بروتوكول ${btn.labelAr}`}
                    value={btn.signal.protocol}
                    onChange={(e) => {
                      onQuickUpdateSignal(btn.id, { protocol: e.target.value as SignalProtocol });
                      flashSaved(btn.id);
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-2 py-1.5 text-xs text-white focus:border-[#E60012] focus:outline-none"
                  >
                    {PROTOCOLS.map((p) => (
                      <option key={p} value={p}>
                        {PROTOCOL_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">KeyCode</span>
                  <input
                    type="number"
                    dir="ltr"
                    min={0}
                    max={999}
                    aria-label={`كود Android لزر ${btn.labelAr}`}
                    value={btn.signal.androidKeyCode}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isInteger(val) && val >= 0 && val <= 999) {
                        onQuickUpdateSignal(btn.id, { androidKeyCode: val });
                        flashSaved(btn.id);
                      }
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-2 py-1.5 font-mono text-xs tabular-nums text-white focus:border-[#E60012] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">Sharp IR</span>
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={`أمر Sharp IR لزر ${btn.labelAr}`}
                    value={btn.signal.irSharpCommand}
                    onChange={(e) => {
                      onQuickUpdateSignal(btn.id, { irSharpCommand: e.target.value });
                      flashSaved(btn.id);
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-2 py-1.5 font-mono text-xs text-white focus:border-[#E60012] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[10px] text-slate-400">تكرار / تأخير</span>
                  <input
                    type="number"
                    dir="ltr"
                    min={1}
                    max={10}
                    aria-label={`عدد نبضات ${btn.labelAr}`}
                    value={btn.signal.repeatCount}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isInteger(val) && val >= 1 && val <= 10) {
                        onQuickUpdateSignal(btn.id, { repeatCount: val });
                        flashSaved(btn.id);
                      }
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-2 py-1.5 font-mono text-xs tabular-nums text-white focus:border-[#E60012] focus:outline-none"
                  />
                </label>
              </div>

              {/* Action Buttons Next to Each Row */}
              <div className="flex shrink-0 items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => onTestFire(btn)}
                  aria-label={`اختبار ${btn.labelAr}`}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/[0.1] px-2.5 text-xs text-slate-200 hover:bg-white/[0.06]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>اختبار</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenFullEditor(btn)}
                  aria-label={`تعديل متقدم لزر ${btn.labelAr}`}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white/[0.09] px-2.5 text-xs font-medium text-white hover:bg-[#E60012]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>تعديل</span>
                </button>
                {btn.isCustomized ? (
                  <button
                    type="button"
                    onClick={() => onResetSingle(btn.id)}
                    aria-label={`استعادة افتراضي ${btn.labelAr}`}
                    title="استعادة الافتراضي"
                    className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-white/[0.1] text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>

      {/* General Response Settings & Backup */}
      <section className="space-y-4 border-t border-white/[0.08] pt-6">
        <h2 className="text-sm font-semibold text-white">إعدادات الاستجابة والملف</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#14181F] px-3.5 py-3 text-xs text-slate-200">
            <span>الاهتزاز اللمسي</span>
            <input
              type="checkbox"
              checked={settings.hapticsEnabled}
              onChange={(e) => onUpdateSettings({ hapticsEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#E60012]"
            />
          </label>
          <label className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#14181F] px-3.5 py-3 text-xs text-slate-200">
            <span>صوت النقرة</span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#E60012]"
            />
          </label>
          <label className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#14181F] px-3.5 py-3 text-xs text-slate-200">
            <span>اختصارات الكيبورد</span>
            <input
              type="checkbox"
              checked={settings.keyboardEnabled}
              onChange={(e) => onUpdateSettings({ keyboardEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#E60012]"
            />
          </label>
          <label className="block rounded-xl border border-white/[0.08] bg-[#14181F] px-3.5 py-2 text-xs text-slate-200">
            <div className="flex items-center justify-between">
              <span>سرعة التكرار</span>
              <bdi dir="ltr" className="font-mono text-slate-400">{settings.turboRepeatMs}ms</bdi>
            </div>
            <input
              type="range"
              min={60}
              max={300}
              step={10}
              value={settings.turboRepeatMs}
              onChange={(e) => onUpdateSettings({ turboRepeatMs: Number(e.target.value) })}
              className="mt-1 w-full accent-[#E60012]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#14181F] p-4">
          <div className="flex items-start gap-2.5">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#E60012]" />
            <div>
              <div className="text-xs font-semibold text-white">
                نسخة Android APK الأصلية (بمستشعر IR عبر ConsumerIrManager)
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">
                ملفات المشروع الأصلي للأندرويد جاهزة داخل مجلد <bdi dir="ltr" className="font-mono text-slate-200">android-native/</bdi> متضمنة كود Kotlin للتحكم الفعلي في مستشعر IR المدمج.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onExportProfile}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1B2029] px-3 text-xs font-medium text-white hover:bg-[#252C38]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1B2029] px-3 text-xs font-medium text-white hover:bg-[#252C38]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>استيراد JSON</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
