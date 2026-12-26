import { useRef, useState } from 'react';
import {
  Copy,
  Download,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { InstallAppSection } from './InstallAppSection';
import type {
  MacroAction,
  RemoteButtonConfig,
  ResponseSettings,
} from '../types/remote';

interface MacrosProfileViewProps {
  macros: MacroAction[];
  buttons: RemoteButtonConfig[];
  settings: ResponseSettings;
  onRunMacro: (macro: MacroAction) => void;
  onAddMacro: (macro: MacroAction) => void;
  onDeleteMacro: (id: string) => void;
  onUpdateSettings: (patch: Partial<ResponseSettings>) => void;
  onExportProfile: () => void;
  onImportProfile: (raw: string) => void;
  onNotify: (message: string, tone?: 'ok' | 'info' | 'error') => void;
}

const LOCAL_BRIDGE_SNIPPET = `// bridge.mjs — Run on a device connected to the same Wi-Fi as your Sharp TV
// npm i express cors  &&  node bridge.mjs
import { execFile } from 'node:child_process';
import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/command', (req, res) => {
  const { ip, signal } = req.body || {};
  const code = Number(signal?.androidKeyCode);
  if (!/^192\\.168\\.\\d+\\.\\d+$/.test(String(ip)) || !Number.isInteger(code)) {
    return res.status(400).json({ ok: false });
  }
  execFile('adb', ['-s', \`\${ip}:5555\`, 'shell', 'input', 'keyevent', String(code)], (err) => {
    res.status(err ? 500 : 200).json({ ok: !err, error: err?.message });
  });
});

app.listen(8765, '0.0.0.0', () => console.log('Sharp Bridge ready on :8765'));`;

export function MacrosProfileView({
  macros,
  buttons,
  settings,
  onRunMacro,
  onAddMacro,
  onDeleteMacro,
  onUpdateSettings,
  onExportProfile,
  onImportProfile,
  onNotify,
}: MacrosProfileViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [macroName, setMacroName] = useState('');
  const [macroBtn1, setMacroBtn1] = useState('power');
  const [macroBtn2, setMacroBtn2] = useState('app_netflix');
  const [macroBtn3, setMacroBtn3] = useState('vol_up');

  const buttonMap = new Map(buttons.map((b) => [b.id, b]));

  const handleCreateMacro = (e: React.FormEvent) => {
    e.preventDefault();
    if (!macroName.trim()) {
      onNotify('أدخل اسم الاختصار أولًا', 'error');
      return;
    }
    const newMacro: MacroAction = {
      id: `macro-${Date.now()}`,
      name: macroName.trim(),
      description: 'تسلسل أوامر مخصص سريع',
      steps: [
        { buttonId: macroBtn1, delayAfterMs: 260 },
        { buttonId: macroBtn2, delayAfterMs: 260 },
        { buttonId: macroBtn3, delayAfterMs: 0 },
      ],
    };
    onAddMacro(newMacro);
    setMacroName('');
    onNotify(`تم حفظ ماكرو «${newMacro.name}»`, 'ok');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportProfile(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const copyBridge = async () => {
    try {
      await navigator.clipboard.writeText(LOCAL_BRIDGE_SNIPPET);
      onNotify('تم نسخ كود الجسر المحلي', 'ok');
    } catch {
      onNotify('تعذّر النسخ تلقائيًا، حدّد النص وانسخه يدويًا', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[980px] space-y-8">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          الأوامر السريعة (الماكرو) وإعدادات الاستجابة
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          اضبط سرعة تكرار الضغط، الاهتزاز، تصدير واستيراد ملف إشاراتك المعايَرة، أو تشغيل جسر الواي فاي المحلي.
        </p>
      </div>

      {/* Response Speed & Tactile Settings */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-white">إعدادات سرعة الاستجابة والتفاعل</h2>
        <div className="divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] bg-[#14181F]">
          <label className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-white">استجابة فورية تفاؤلية</div>
              <div className="text-xs text-slate-400">تحديث الشاشة والمؤشر لحظيًا فور الضغط قبل انتهاء رد الشبكة</div>
            </div>
            <input
              type="checkbox"
              checked={settings.optimisticUi}
              onChange={(e) => onUpdateSettings({ optimisticUi: e.target.checked })}
              className="h-4 w-4 accent-[#E60012]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-white">الاهتزاز اللمسي (Haptics)</div>
              <div className="text-xs text-slate-400">اهتزاز خفيف وسريع عند الضغط على الأزرار من الهاتف</div>
            </div>
            <input
              type="checkbox"
              checked={settings.hapticsEnabled}
              onChange={(e) => onUpdateSettings({ hapticsEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#E60012]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-white">صوت النقرة الميكانيكية</div>
              <div className="text-xs text-slate-400">صوت ناعم يحاكي ضغط أزرار ريموت شارب الأصلي</div>
            </div>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#E60012]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-white">اختصارات لوحة المفاتيح</div>
              <div className="text-xs text-slate-400">الأسهم للتنقل، Enter موافق، + / - الصوت، M كتم، P الطاقة</div>
            </div>
            <input
              type="checkbox"
              checked={settings.keyboardEnabled}
              onChange={(e) => onUpdateSettings({ keyboardEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#E60012]"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 px-4 py-4 sm:grid-cols-2">
            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">سرعة التكرار عند الضغط المطول</span>
                <span className="font-mono tabular-nums text-slate-400" dir="ltr">
                  {settings.turboRepeatMs} ms
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={300}
                step={10}
                value={settings.turboRepeatMs}
                onChange={(e) => onUpdateSettings({ turboRepeatMs: Number(e.target.value) })}
                className="w-full accent-[#E60012]"
              />
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">مهلة انتظار أمر الشبكة</span>
                <span className="font-mono tabular-nums text-slate-400" dir="ltr">
                  {settings.commandTimeoutMs} ms
                </span>
              </div>
              <input
                type="range"
                min={400}
                max={3000}
                step={100}
                value={settings.commandTimeoutMs}
                onChange={(e) => onUpdateSettings({ commandTimeoutMs: Number(e.target.value) })}
                className="w-full accent-[#E60012]"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Macros Section */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-white">اختصارات الماكرو السريعة</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {macros.map((macro) => (
            <div
              key={macro.id}
              className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#14181F] p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">{macro.name}</h3>
                  <button
                    type="button"
                    onClick={() => onDeleteMacro(macro.id)}
                    aria-label={`حذف ماكرو ${macro.name}`}
                    className="text-slate-500 transition-colors hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-400">{macro.description}</p>
                <p className="mt-2.5 text-[11px] text-slate-500">
                  {macro.steps
                    .map((s) => buttonMap.get(s.buttonId)?.labelAr ?? s.buttonId)
                    .join(' ← ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRunMacro(macro)}
                className="mt-4 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-white/[0.08] text-xs font-medium text-white transition-colors hover:bg-[#E60012]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>تشغيل الآن</span>
              </button>
            </div>
          ))}
        </div>

        {/* Add Custom Macro */}
        <form
          onSubmit={handleCreateMacro}
          className="grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-[#12161C] p-4 sm:grid-cols-5 sm:items-end"
        >
          <label className="block sm:col-span-1">
            <span className="mb-1 block text-xs text-slate-400">اسم الماكرو</span>
            <input
              type="text"
              value={macroName}
              onChange={(e) => setMacroName(e.target.value)}
              placeholder="وضع المباراة"
              className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 text-xs text-white focus:border-[#E60012] focus:outline-none"
            />
          </label>
          {[
            { label: 'الخطوة 1', val: macroBtn1, set: setMacroBtn1 },
            { label: 'الخطوة 2', val: macroBtn2, set: setMacroBtn2 },
            { label: 'الخطوة 3', val: macroBtn3, set: setMacroBtn3 },
          ].map((slot) => (
            <label key={slot.label} className="block">
              <span className="mb-1 block text-xs text-slate-400">{slot.label}</span>
              <select
                value={slot.val}
                onChange={(e) => slot.set(e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-2.5 py-2 text-xs text-white focus:border-[#E60012] focus:outline-none"
              >
                {buttons.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.labelAr}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button
            type="submit"
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-[#E60012] px-3 py-2 text-xs font-semibold text-white hover:bg-[#C90010]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة ماكرو</span>
          </button>
        </form>
      </section>

      {/* Export / Import Profile */}
      <section className="flex flex-col gap-3 border-y border-white/[0.08] py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">حفظ واستيراد ملف الإشارات (JSON)</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            احتفظ بنسخة احتياطية من معايرتك لجميع أزرار ريموت شارب 65&quot; وانقلها لأي جهاز آخر.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onExportProfile}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#181C22] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222832]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تصدير JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#181C22] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222832]"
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
      </section>

      {/* Install as Android App / Export APK */}
      <InstallAppSection onNotify={onNotify} />

      {/* Local Wi-Fi Bridge Helper */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">جسر الواي فاي المحلي (للتحكم المباشر في المنزل)</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              شغّل هذا السكربت البسيط على أي جهاز متصل بنفس شبكة الواي فاي مع شاشة شارب وأدخل عنوانه في صفحة الشبكة للتحكم الفعلي عبر ADB.
            </p>
          </div>
          <button
            type="button"
            onClick={copyBridge}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#181C22] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#222832]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>نسخ الكود</span>
          </button>
        </div>
        <pre
          dir="ltr"
          className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0B0D11] p-4 font-mono text-[11px] leading-relaxed text-slate-300"
        >
          {LOCAL_BRIDGE_SNIPPET}
        </pre>
      </section>
    </div>
  );
}
