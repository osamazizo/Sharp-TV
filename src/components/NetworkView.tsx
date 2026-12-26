import { useState } from 'react';
import {
  Check,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
  Tv,
  Wifi,
  X,
} from 'lucide-react';
import type { TvConnectionMode, TvDevice } from '../types/remote';
import {
  discoverNetworkTvs,
  pingTvDevice,
} from '../utils/tvClient';
import { isValidPairingPin, validateDeviceInput } from '../utils/remoteEngine';

interface NetworkViewProps {
  devices: TvDevice[];
  activeDeviceId: string | null;
  onSelectDevice: (device: TvDevice) => void;
  onMergeDiscovered: (found: TvDevice[]) => void;
  onAddManualDevice: (device: TvDevice) => void;
  onRemoveDevice: (id: string) => void;
  onMarkPaired: (id: string) => void;
  onNotify: (message: string, tone?: 'ok' | 'info' | 'error') => void;
}

const MODE_LABELS: Record<TvConnectionMode, string> = {
  android_tv_v2: 'Android TV Remote v2 (6466)',
  adb_bridge: 'ADB عبر الواي فاي (5555)',
  lan_bridge: 'جسر محلي HTTP Bridge',
  simulator: 'محاكي تفاعلي',
};

export function NetworkView({
  devices,
  activeDeviceId,
  onSelectDevice,
  onMergeDiscovered,
  onAddManualDevice,
  onRemoveDevice,
  onMarkPaired,
  onNotify,
}: NetworkViewProps) {
  const [scanning, setScanning] = useState(false);
  const [lastScanMessage, setLastScanMessage] = useState<string | null>(null);
  const [lastScanMeta, setLastScanMeta] = useState<{
    environment: 'local_lan' | 'cloud_isolated';
    scanDurationMs: number;
    foundCount: number;
  } | null>(null);
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [pingResults, setPingResults] = useState<Record<string, { ok: boolean; latencyMs: number; message: string }>>({});

  // Quick pairing dialog state
  const [pairingTarget, setPairingTarget] = useState<TvDevice | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pairingBusy, setPairingBusy] = useState(false);

  // Manual add form
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualName, setManualName] = useState('Sharp 65" — غرفة المعيشة');
  const [manualIp, setManualIp] = useState('192.168.1.42');
  const [manualPort, setManualPort] = useState('6466');
  const [manualMode, setManualMode] = useState<TvConnectionMode>('android_tv_v2');
  const [manualBridgeUrl, setManualBridgeUrl] = useState('');
  const [manualErrors, setManualErrors] = useState<Record<string, string>>({});

  const handleScan = async () => {
    setScanning(true);
    setLastScanMessage(null);
    const result = await discoverNetworkTvs(2800);
    setScanning(false);
    setLastScanMessage(result.message);
    setLastScanMeta({
      environment: result.environment,
      scanDurationMs: result.scanDurationMs,
      foundCount: result.devices.length,
    });
    if (result.devices.length > 0) {
      onMergeDiscovered(result.devices);
      onNotify(`تم العثور على ${result.devices.length} شاشة على الشبكة`, 'ok');
    } else {
      onNotify('اكتمل فحص الشبكة', 'info');
    }
  };

  const handlePing = async (device: TvDevice) => {
    setPingingId(device.id);
    const res = await pingTvDevice(device);
    setPingingId(null);
    setPingResults((prev) => ({
      ...prev,
      [device.id]: { ok: res.reachable, latencyMs: res.latencyMs, message: res.message },
    }));
    onNotify(res.message, res.reachable ? 'ok' : 'error');
  };

  const handleQuickConnect = (device: TvDevice) => {
    if (device.requiresPin && !device.paired) {
      setPairingTarget(device);
      setPinInput('');
      setPinError(null);
      return;
    }
    onSelectDevice(device);
    onNotify(`تم الاتصال بـ ${device.name}`, 'ok');
  };

  const handleConfirmPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairingTarget) return;
    if (!isValidPairingPin(pinInput)) {
      setPinError('أدخل الرمز الظاهر على الشاشة (6 أحرف/أرقام Hex أو 4–8 أرقام).');
      return;
    }
    setPairingBusy(true);
    setPinError(null);

    if (pairingTarget.source !== 'simulator') {
      try {
        const res = await fetch('/api/tv/pair', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ip: pairingTarget.ip, pin: pinInput.trim() }),
        });
        const data = (await res.json()) as { ok: boolean; message?: string };
        if (!data.ok) {
          setPinError(data.message || 'فشل الاقتران، تحقق من الرمز.');
          setPairingBusy(false);
          return;
        }
      } catch {
        setPinError('تعذّر إرسال رمز الاقتران للشاشة.');
        setPairingBusy(false);
        return;
      }
    } else {
      await new Promise((r) => window.setTimeout(r, 180));
    }

    setPairingBusy(false);
    const target = { ...pairingTarget, paired: true };
    onMarkPaired(target.id);
    onSelectDevice(target);
    setPairingTarget(null);
    onNotify(`تم إقران ${target.name} والاتصال بنجاح`, 'ok');
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const portNum = Number(manualPort);
    const check = validateDeviceInput({
      name: manualName,
      ip: manualIp,
      port: portNum,
      protocol: manualMode,
      bridgeUrl: manualBridgeUrl,
    });
    if (!check.valid) {
      setManualErrors(check.errors);
      return;
    }
    const newDevice: TvDevice = {
      id: `manual-${manualIp.trim()}-${Date.now()}`,
      name: manualName.trim(),
      model: MODE_LABELS[manualMode],
      ip: manualIp.trim(),
      port: portNum,
      protocol: manualMode,
      source: 'manual',
      paired: manualMode !== 'android_tv_v2',
      requiresPin: manualMode === 'android_tv_v2',
      bridgeUrl: manualBridgeUrl.trim() || undefined,
      lastSeen: new Date().toISOString(),
      capabilities: [MODE_LABELS[manualMode]],
    };
    onAddManualDevice(newDevice);
    onSelectDevice(newDevice);
    setManualErrors({});
    setShowManualForm(false);
    onNotify(`تمت إضافة ${newDevice.name} واختيارها للتحكم`, 'ok');
  };

  const lanDevices = devices.filter((d) => d.source !== 'simulator');
  const simDevices = devices.filter((d) => d.source === 'simulator');

  const renderDeviceRow = (device: TvDevice) => {
    const isActive = device.id === activeDeviceId;
    const ping = pingResults[device.id];
    const sourceLabel =
      device.source === 'ssdp'
        ? 'اكتشاف SSDP'
        : device.source === 'subnet'
          ? 'فحص الشبكة'
          : device.source === 'manual'
            ? 'مضاف يدويًا'
            : 'محاكي تفاعلي';

    return (
      <li
        key={device.id}
        className={`flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
          isActive
            ? 'border-[#E60012]/50 bg-[#1A1519]'
            : 'border-white/[0.08] bg-[#14181F] hover:border-white/[0.15]'
        }`}
      >
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isActive
                ? 'bg-[#E60012]/15 text-[#FF4D4D]'
                : 'bg-white/[0.05] text-slate-300'
            }`}
          >
            <Tv className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-white">
                <bdi>{device.name}</bdi>
              </h3>
              {isActive ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  متصل حاليًا
                </span>
              ) : null}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span>{device.model}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums" dir="ltr">
                {device.ip}:{device.port}
              </span>
              <span aria-hidden="true">·</span>
              <span>{sourceLabel}</span>
              {ping || device.latencyMs !== undefined ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-300" dir="ltr">
                    {ping ? `${ping.latencyMs}ms` : `${device.latencyMs}ms`}
                  </span>
                </>
              ) : null}
            </p>
            {ping && !ping.ok ? (
              <p className="mt-1 text-xs text-rose-400">{ping.message}</p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => handlePing(device)}
            disabled={pingingId === device.id}
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${pingingId === device.id ? 'animate-spin' : ''}`} />
            <span>اختبار</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickConnect(device)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              isActive
                ? 'bg-white/[0.08] text-slate-200 hover:bg-white/[0.12]'
                : 'bg-[#E60012] text-white hover:bg-[#C90010]'
            }`}
          >
            {device.requiresPin && !device.paired ? (
              <>
                <KeyRound className="h-3.5 w-3.5" />
                <span>إقران واتصال</span>
              </>
            ) : isActive ? (
              <span>إعادة التحديد</span>
            ) : (
              <span>اتصال سريع</span>
            )}
          </button>

          {device.source === 'manual' ? (
            <button
              type="button"
              onClick={() => onRemoveDevice(device.id)}
              aria-label={`حذف ${device.name}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-[960px] space-y-8">
      {/* Header & Primary Discovery Action */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            اكتشاف شاشات Sharp على الواي فاي
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-slate-400">
            يبحث تلقائيًا عن شاشات Sharp AQUOS و Android TV على نفس شبكة الواي فاي باستخدام SSDP وفحص منافذ الاتصال السريع (6466 / 5555).
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-[#181C22] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#222832]"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة IP يدوي</span>
          </button>

          <button
            type="button"
            onClick={handleScan}
            disabled={scanning}
            className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#E60012] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C90010] disabled:opacity-70"
          >
            <Wifi className={`h-4 w-4 ${scanning ? 'animate-pulse' : ''}`} />
            <span>{scanning ? 'جاري البحث...' : 'بحث عن الشاشات'}</span>
          </button>
        </div>
      </div>

      {/* Scan feedback notice */}
      {lastScanMessage ? (
        <div
          role="status"
          className="flex flex-col gap-1 border-y border-white/[0.08] py-3.5 text-sm text-slate-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{lastScanMessage}</p>
          {lastScanMeta ? (
            <span className="shrink-0 font-mono text-xs tabular-nums text-slate-400" dir="ltr">
              {lastScanMeta.foundCount} found · {lastScanMeta.scanDurationMs}ms
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Manual IP Add Form */}
      {showManualForm ? (
        <form
          onSubmit={handleAddManual}
          className="rounded-2xl border border-white/[0.1] bg-[#14181F] p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">إضافة شاشة يدويًا عبر الشبكة</h2>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              aria-label="إغلاق نموذج الإضافة اليدوية"
              className="text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">اسم الشاشة</span>
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 text-sm text-white focus:border-[#E60012] focus:outline-none"
              />
              {manualErrors.name ? (
                <span className="mt-1 block text-xs text-rose-400">{manualErrors.name}</span>
              ) : null}
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">طريقة الاتصال</span>
              <select
                value={manualMode}
                onChange={(e) => {
                  const mode = e.target.value as TvConnectionMode;
                  setManualMode(mode);
                  if (mode === 'adb_bridge') setManualPort('5555');
                  else if (mode === 'android_tv_v2') setManualPort('6466');
                  else if (mode === 'lan_bridge') setManualPort('8765');
                }}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 text-sm text-white focus:border-[#E60012] focus:outline-none"
              >
                <option value="android_tv_v2">{MODE_LABELS.android_tv_v2}</option>
                <option value="adb_bridge">{MODE_LABELS.adb_bridge}</option>
                <option value="lan_bridge">{MODE_LABELS.lan_bridge}</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">عنوان IP للشاشة</span>
              <input
                type="text"
                dir="ltr"
                placeholder="192.168.1.42"
                value={manualIp}
                onChange={(e) => setManualIp(e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm text-white focus:border-[#E60012] focus:outline-none"
              />
              {manualErrors.ip ? (
                <span className="mt-1 block text-xs text-rose-400">{manualErrors.ip}</span>
              ) : null}
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">المنفذ (Port)</span>
              <input
                type="number"
                dir="ltr"
                min={1}
                max={65535}
                value={manualPort}
                onChange={(e) => setManualPort(e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-[#E60012] focus:outline-none"
              />
              {manualErrors.port ? (
                <span className="mt-1 block text-xs text-rose-400">{manualErrors.port}</span>
              ) : null}
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">
                رابط الجسر المحلي المباشر (اختياري — لاستجابة فورية من المتصفح على نفس الواي فاي)
              </span>
              <input
                type="url"
                dir="ltr"
                placeholder="http://192.168.1.10:8765/command"
                value={manualBridgeUrl}
                onChange={(e) => setManualBridgeUrl(e.target.value)}
                className="w-full rounded-lg border border-white/[0.1] bg-[#0E1014] px-3 py-2 font-mono text-sm text-white focus:border-[#E60012] focus:outline-none"
              />
              {manualErrors.bridgeUrl ? (
                <span className="mt-1 block text-xs text-rose-400">{manualErrors.bridgeUrl}</span>
              ) : null}
            </label>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#E60012] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C90010]"
            >
              حفظ والاتصال
            </button>
          </div>
        </form>
      ) : null}

      {/* Discovered / Manual LAN Devices */}
      <section aria-label="الأجهزة المكتشفة على الشبكة">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">
            الشاشات على شبكة الواي فاي ({lanDevices.length})
          </h2>
        </div>

        {lanDevices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#12161C] px-5 py-8 text-center">
            <p className="text-sm font-medium text-slate-200">
              لم تتم إضافة أو اكتشاف شاشة حقيقية بعد
            </p>
            <p className="mt-1 text-xs text-slate-400">
              اضغط «بحث عن الشاشات» لفحص شبكة الواي فاي المحلية، أو أضف عنوان IP الشاشة يدويًا.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">{lanDevices.map(renderDeviceRow)}</ul>
        )}
      </section>

      {/* Interactive Simulator TVs */}
      <section aria-label="شاشات المحاكاة التفاعلية">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-slate-200">
            شاشات المحاكاة للاختبار الفوري ({simDevices.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            مفيدة لتجربة كل أزرار الريموت وتعديل الإشارات واختبار نافذة الاقتران برمز PIN قبل الربط بالشبكة المنزلية.
          </p>
        </div>
        <ul className="space-y-2.5">{simDevices.map(renderDeviceRow)}</ul>
      </section>

      {/* Quick Pairing PIN Dialog */}
      {pairingTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPairingTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pairing-title"
            className="w-full max-w-md rounded-t-3xl border border-white/[0.1] bg-[#14181F] p-5 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="pairing-title" className="text-base font-bold text-white">
                  إقران {pairingTarget.name}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  أدخل رمز الاقتران الظاهر على شاشة التلفزيون (مثل <span className="font-mono" dir="ltr">A4F921</span> أو <span className="font-mono" dir="ltr">482910</span>).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPairingTarget(null)}
                aria-label="إغلاق نافذة الاقتران"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPair} className="mt-4 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  رمز الاقتران (PIN)
                </span>
                <input
                  type="text"
                  dir="ltr"
                  autoFocus
                  maxLength={8}
                  placeholder="A4F921"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.toUpperCase());
                    setPinError(null);
                  }}
                  className="w-full rounded-xl border border-white/[0.12] bg-[#0E1014] px-4 py-3 text-center font-mono text-xl font-semibold tracking-[0.28em] text-white focus:border-[#E60012] focus:outline-none"
                />
                {pinError ? (
                  <span className="mt-1.5 block text-xs text-rose-400">{pinError}</span>
                ) : null}
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPairingTarget(null)}
                  className="min-h-[40px] rounded-lg px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={pairingBusy}
                  className="min-h-[40px] rounded-lg bg-[#E60012] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C90010] disabled:opacity-60"
                >
                  {pairingBusy ? 'جاري الإقران...' : 'تأكيد الاقتران والاتصال'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
