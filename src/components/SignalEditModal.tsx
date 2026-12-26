import { useEffect, useState } from 'react';
import { RotateCcw, Send, X } from 'lucide-react';
import { PROTOCOL_LABELS } from '../data/sharpButtons';
import type {
  ButtonSignalConfig,
  RemoteButtonConfig,
  SignalProtocol,
} from '../types/remote';
import { formatSignalPreview, validateButtonSignal } from '../utils/remoteEngine';

interface SignalEditModalProps {
  button: RemoteButtonConfig | null;
  onClose: () => void;
  onSave: (id: string, signal: ButtonSignalConfig, labelAr: string) => void;
  onReset: (id: string) => void;
  onTestFire: (tempButton: RemoteButtonConfig) => void;
}

const PROTOCOLS: SignalProtocol[] = [
  'android_tv',
  'adb_tcp',
  'ir_sharp',
  'ir_nec',
  'http',
  'ws',
];

export function SignalEditModal({
  button,
  onClose,
  onSave,
  onReset,
  onTestFire,
}: SignalEditModalProps) {
  const [labelAr, setLabelAr] = useState('');
  const [draft, setDraft] = useState<ButtonSignalConfig | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (button) {
      setLabelAr(button.labelAr);
      setDraft({ ...button.signal });
      setErrors({});
    }
  }, [button]);

  if (!button || !draft) return null;

  const update = <K extends keyof ButtonSignalConfig>(
    key: K,
    value: ButtonSignalConfig[K],
  ) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateButtonSignal(draft);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    onSave(button.id, draft, labelAr.trim() || button.labelAr);
    onClose();
  };

  const previewBtn: RemoteButtonConfig = {
    ...button,
    labelAr: labelAr.trim() || button.labelAr,
    signal: draft,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signal-edit-title"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-white/[0.1] bg-[#14181F] shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 id="signal-edit-title" className="text-base font-bold text-white">
              تعديل إشارة زر «{button.labelAr}»
            </h2>
            <p className="mt-0.5 font-mono text-xs text-slate-400" dir="ltr">
              {button.labelEn} · {formatSignalPreview(previewBtn)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة تعديل الإشارة"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="overflow-y-auto px-5 py-4">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  اسم الزر على الواجهة
                </span>
                <input
                  type="text"
                  value={labelAr}
                  onChange={(e) => setLabelAr(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 text-sm text-white focus:border-[#E60012] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  بروتوكول الإرسال
                </span>
                <select
                  value={draft.protocol}
                  onChange={(e) => update('protocol', e.target.value as SignalProtocol)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 text-sm text-white focus:border-[#E60012] focus:outline-none"
                >
                  {PROTOCOLS.map((proto) => (
                    <option key={proto} value={proto}>
                      {PROTOCOL_LABELS[proto]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Android KeyEvent settings */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  Android KeyCode (رقم)
                </span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  dir="ltr"
                  value={draft.androidKeyCode}
                  onChange={(e) => update('androidKeyCode', Number(e.target.value))}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#E60012] focus:outline-none"
                />
                {errors.androidKeyCode ? (
                  <span className="mt-1 block text-xs text-rose-400">{errors.androidKeyCode}</span>
                ) : null}
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  اسم الأمر (KEYCODE)
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.androidKeyName}
                  onChange={(e) => update('androidKeyName', e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm text-white focus:border-[#E60012] focus:outline-none"
                />
                {errors.androidKeyName ? (
                  <span className="mt-1 block text-xs text-rose-400">{errors.androidKeyName}</span>
                ) : null}
              </label>
            </div>

            {/* IR Sharp / NEC codes */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  عنوان Sharp IR
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.irSharpAddress}
                  onChange={(e) => update('irSharpAddress', e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm text-white focus:border-[#E60012] focus:outline-none"
                />
                {errors.irSharpAddress ? (
                  <span className="mt-1 block text-xs text-rose-400">{errors.irSharpAddress}</span>
                ) : null}
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  أمر Sharp IR
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.irSharpCommand}
                  onChange={(e) => update('irSharpCommand', e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm text-white focus:border-[#E60012] focus:outline-none"
                />
                {errors.irSharpCommand ? (
                  <span className="mt-1 block text-xs text-rose-400">{errors.irSharpCommand}</span>
                ) : null}
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  كود IR NEC Hex
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.irNecHex}
                  onChange={(e) => update('irNecHex', e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm text-white focus:border-[#E60012] focus:outline-none"
                />
                {errors.irNecHex ? (
                  <span className="mt-1 block text-xs text-rose-400">{errors.irNecHex}</span>
                ) : null}
              </label>
            </div>

            {/* HTTP / WebSocket custom payload fields */}
            {draft.protocol === 'http' ? (
              <div className="space-y-3 border-t border-white/[0.07] pt-3">
                <div className="grid grid-cols-[110px_1fr] gap-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-300">الطريقة</span>
                    <select
                      dir="ltr"
                      value={draft.httpMethod}
                      onChange={(e) => update('httpMethod', e.target.value as 'GET' | 'POST')}
                      className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-2.5 py-2 font-mono text-sm text-white focus:border-[#E60012] focus:outline-none"
                    >
                      <option value="POST">POST</option>
                      <option value="GET">GET</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-300">
                      رابط الطلب المخصص (HTTP)
                    </span>
                    <input
                      type="url"
                      dir="ltr"
                      placeholder="http://192.168.1.10:8765/key"
                      value={draft.httpUrl}
                      onChange={(e) => update('httpUrl', e.target.value)}
                      className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm text-white focus:border-[#E60012] focus:outline-none"
                    />
                    {errors.httpUrl ? (
                      <span className="mt-1 block text-xs text-rose-400">{errors.httpUrl}</span>
                    ) : null}
                  </label>
                </div>
                {draft.httpMethod === 'POST' ? (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-300">
                      بيانات الطلب (JSON Body)
                    </span>
                    <textarea
                      dir="ltr"
                      rows={2}
                      value={draft.httpBody}
                      onChange={(e) => update('httpBody', e.target.value)}
                      className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-xs text-white focus:border-[#E60012] focus:outline-none"
                    />
                  </label>
                ) : null}
              </div>
            ) : null}

            {draft.protocol === 'ws' ? (
              <label className="block border-t border-white/[0.07] pt-3">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  رسالة WebSocket
                </span>
                <textarea
                  dir="ltr"
                  rows={2}
                  value={draft.wsPayload}
                  onChange={(e) => update('wsPayload', e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-xs text-white focus:border-[#E60012] focus:outline-none"
                />
              </label>
            ) : null}

            {/* Timing & Repeat Calibration */}
            <div className="grid grid-cols-3 gap-3 border-t border-white/[0.07] pt-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  عدد النبضات
                </span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  dir="ltr"
                  value={draft.repeatCount}
                  onChange={(e) => update('repeatCount', Number(e.target.value))}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#E60012] focus:outline-none"
                />
                {errors.repeatCount ? (
                  <span className="mt-1 block text-xs text-rose-400">{errors.repeatCount}</span>
                ) : null}
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  سرعة الضغط المطول (ms)
                </span>
                <input
                  type="number"
                  min={40}
                  max={1000}
                  dir="ltr"
                  value={draft.holdRepeatMs}
                  onChange={(e) => update('holdRepeatMs', Number(e.target.value))}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#E60012] focus:outline-none"
                />
                {errors.holdRepeatMs ? (
                  <span className="mt-1 block text-xs text-rose-400">{errors.holdRepeatMs}</span>
                ) : null}
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  تأخير قبل الإرسال (ms)
                </span>
                <input
                  type="number"
                  min={0}
                  max={2000}
                  dir="ltr"
                  value={draft.delayMs}
                  onChange={(e) => update('delayMs', Number(e.target.value))}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#E60012] focus:outline-none"
                />
                {errors.delayMs ? (
                  <span className="mt-1 block text-xs text-rose-400">{errors.delayMs}</span>
                ) : null}
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">
                ملاحظة المعايرة (اختياري)
              </span>
              <input
                type="text"
                placeholder="مثال: متطابق مع ريموت شارب الأصلي GJ221-C"
                value={draft.customNote}
                onChange={(e) => update('customNote', e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 text-sm text-white focus:border-[#E60012] focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onReset(button.id);
                  onClose();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>الافتراضي</span>
              </button>
              <button
                type="button"
                onClick={() => onTestFire(previewBtn)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#1E242E] px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-[#272F3C]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>اختبار الإشارة</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-lg px-4 py-2 text-xs font-medium text-slate-400 transition-colors hover:text-white"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="min-h-[38px] rounded-lg bg-[#E60012] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C90010]"
              >
                حفظ الإشارة
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
