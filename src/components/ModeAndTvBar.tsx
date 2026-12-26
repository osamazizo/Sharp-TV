import { useState } from 'react';
import {
  Check,
  ChevronDown,
  KeyRound,
  Plus,
  Radio,
  RefreshCw,
  Tv,
  Wifi,
  X,
} from 'lucide-react';
import type { TvConnectionMode, TvDevice } from '../types/remote';
import type { TransmitMode } from '../utils/irEncoder';
import { detectNativeIrHardware } from '../utils/irEncoder';
import { isValidPairingPin, validateDeviceInput } from '../utils/remoteEngine';
import { discoverNetworkTvs } from '../utils/tvClient';

interface ModeAndTvBarProps {
  transmitMode: TransmitMode;
  onChangeMode: (mode: TransmitMode) => void;
  devices: TvDevice[];
  activeDevice: TvDevice | null;
  onSelectDevice: (device: TvDevice) => void;
  onMergeDiscovered: (found: TvDevice[]) => void;
  onAddManualDevice: (device: TvDevice) => void;
  onMarkPaired: (id: string) => void;
  onNotify: (message: string, tone?: 'ok' | 'info' | 'error') => void;
}

export function ModeAndTvBar({
  transmitMode,
  onChangeMode,
  devices,
  activeDevice,
  onSelectDevice,
  onMergeDiscovered,
  onAddManualDevice,
  onMarkPaired,
  onNotify,
}: ModeAndTvBarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Manual IP fields
  const [manualName, setManualName] = useState('Sharp 65" Android TV');
  const [manualIp, setManualIp] = useState('192.168.1.42');
  const [manualPort, setManualPort] = useState('6466');
  const [manualMode, setManualMode] = useState<TvConnectionMode>('android_tv_v2');
  const [manualBridgeUrl, setManualBridgeUrl] = useState('');
  const [manualErr, setManualErr] = useState<string | null>(null);

  // Pairing dialog
  const [pairingTarget, setPairingTarget] = useState<TvDevice | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pairingBusy, setPairingBusy] = useState(false);

  const irInfo = detectNativeIrHardware();

  const handleScan = async () => {
    setScanning(true);
    setScanMsg(null);
    const res = await discoverNetworkTvs(2600);
    setScanning(false);
    setScanMsg(res.message);
    if (res.devices.length > 0) {
      onMergeDiscovered(res.devices);
      onNotify(`تم العثور على ${res.devices.length} شاشة على الواي فاي`, 'ok');
    } else {
      onNotify('اكتمل فحص الشبكة', 'info');
    }
  };

  const handlePickDevice = (device: TvDevice) => {
    if (device.requiresPin && !device.paired) {
      setPairingTarget(device);
      setPinInput('');
      setPinError(null);
      return;
    }
    onSelectDevice(device);
    setPickerOpen(false);
    onNotify(`تم اختيار ${device.name}`, 'ok');
  };

  const handleConfirmPair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairingTarget) return;
    if (!isValidPairingPin(pinInput)) {
      setPinError('أدخل رمز الاقتران (6 أحرف/أرقام Hex أو 4–8 أرقام).');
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
          setPinError(data.message || 'فشل الاقتران.');
          setPairingBusy(false);
          return;
        }
      } catch {
        setPinError('تعذّر إرسال رمز الاقتران للشاشة.');
        setPairingBusy(false);
        return;
      }
    }
    setPairingBusy(false);
    onMarkPaired(pairingTarget.id);
    onSelectDevice({ ...pairingTarget, paired: true });
    setPairingTarget(null);
    setPickerOpen(false);
    onNotify(`تم إقران ${pairingTarget.name} بنجاح`, 'ok');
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
      setManualErr(Object.values(check.errors)[0] || 'تحقق من البيانات');
      return;
    }
    const dev: TvDevice = {
      id: `manual-${manualIp.trim()}-${Date.now()}`,
      name: manualName.trim(),
      model: manualMode === 'adb_bridge' ? 'ADB Wi-Fi' : 'Android TV v2',
      ip: manualIp.trim(),
      port: portNum,
      protocol: manualMode,
      source: 'manual',
      paired: manualMode !== 'android_tv_v2',
      requiresPin: manualMode === 'android_tv_v2',
      bridgeUrl: manualBridgeUrl.trim() || undefined,
      lastSeen: new Date().toISOString(),
    };
    onAddManualDevice(dev);
    onSelectDevice(dev);
    setManualErr(null);
    setShowAddForm(false);
    setPickerOpen(false);
    onNotify(`تمت إضافة ${dev.name} والاتصال بها`, 'ok');
  };

  return (
    <div className="mx-auto mb-3.5 w-full max-w-[356px] space-y-2.5">
      {/* IR / Wi-Fi Segmented Control */}
      <div
        role="tablist"
        aria-label="طريقة إرسال الأوامر"
        className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#14181F] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={transmitMode === 'ir'}
          onClick={() => onChangeMode('ir')}
          className={`flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors ${
            transmitMode === 'ir'
              ? 'bg-[#E60012] text-white'
              : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          <span>مستشعر IR</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={transmitMode === 'wifi'}
          onClick={() => onChangeMode('wifi')}
          className={`flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors ${
            transmitMode === 'wifi'
              ? 'bg-[#E60012] text-white'
              : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
          }`}
        >
          <Wifi className="h-3.5 w-3.5" />
          <span>واي فاي Wi-Fi</span>
        </button>
      </div>

      {/* Mode-specific inline selector */}
      {transmitMode === 'wifi' ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            aria-label="اختيار الشاشة المتصلة عبر الواي فاي"
            className="flex min-h-[40px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-white/[0.1] bg-[#14181F] px-3 text-xs text-slate-100 transition-colors hover:border-white/[0.2]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Tv className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate font-medium">
                <bdi>{activeDevice ? activeDevice.name : 'اختر الشاشة'}</bdi>
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => {
              setPickerOpen(true);
              void handleScan();
            }}
            aria-label="بحث عن الشاشات على الواي فاي"
            title="بحث على الواي فاي"
            className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-[#14181F] text-slate-300 transition-colors hover:bg-[#1E242E] hover:text-white"
          >
            <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
          </button>
        </div>
      ) : (
        <p className="text-center text-[11px] text-slate-400">
          {irInfo.available
            ? 'مستشعر IR المدمج في الهاتف جاهز (Sharp 15-bit / NEC · 38kHz)'
            : irInfo.source === 'native_android'
              ? 'هذا الهاتف لا يملك مستشعر IR مدمج — بدّل إلى Wi-Fi'
              : 'يعمل المستشعر الفعلي عند تثبيت نسخة Android APK على هاتف يدعم IR'}
        </p>
      )}

      {/* Wi-Fi TV Picker Sheet / Modal */}
      {pickerOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPickerOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tv-picker-title"
            className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-white/[0.1] bg-[#14181F] shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
              <h2 id="tv-picker-title" className="text-sm font-bold text-white">
                اختيار شاشة Sharp عبر الواي فاي
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="إغلاق قائمة الشاشات"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
              <button
                type="button"
                onClick={handleScan}
                disabled={scanning}
                className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#E60012] px-3 text-xs font-semibold text-white hover:bg-[#C90010] disabled:opacity-65"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
                <span>{scanning ? 'جاري البحث...' : 'بحث عن الشاشات'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/[0.12] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>IP يدوي</span>
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-3 space-y-2.5">
              {scanMsg ? (
                <p className="rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] leading-relaxed text-slate-300">
                  {scanMsg}
                </p>
              ) : null}

              {showAddForm ? (
                <form
                  onSubmit={handleAddManual}
                  className="space-y-2.5 rounded-xl border border-white/[0.1] bg-[#0E1014] p-3"
                >
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="اسم الشاشة"
                    className="w-full rounded-lg border border-white/[0.1] bg-[#14181F] px-3 py-2 text-xs text-white focus:border-[#E60012] focus:outline-none"
                  />
                  <div className="grid grid-cols-[1fr_88px] gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={manualIp}
                      onChange={(e) => setManualIp(e.target.value)}
                      placeholder="192.168.1.42"
                      className="w-full rounded-lg border border-white/[0.1] bg-[#14181F] px-3 py-2 font-mono text-xs text-white focus:border-[#E60012] focus:outline-none"
                    />
                    <input
                      type="number"
                      dir="ltr"
                      value={manualPort}
                      onChange={(e) => setManualPort(e.target.value)}
                      placeholder="6466"
                      className="w-full rounded-lg border border-white/[0.1] bg-[#14181F] px-2.5 py-2 font-mono text-xs text-white focus:border-[#E60012] focus:outline-none"
                    />
                  </div>
                  <select
                    value={manualMode}
                    onChange={(e) => {
                      const m = e.target.value as TvConnectionMode;
                      setManualMode(m);
                      setManualPort(m === 'adb_bridge' ? '5555' : m === 'lan_bridge' ? '8765' : '6466');
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#14181F] px-3 py-2 text-xs text-white focus:border-[#E60012] focus:outline-none"
                  >
                    <option value="android_tv_v2">Android TV Remote v2 (6466)</option>
                    <option value="adb_bridge">ADB عبر الواي فاي (5555)</option>
                    <option value="lan_bridge">جسر محلي HTTP Bridge</option>
                  </select>
                  <input
                    type="url"
                    dir="ltr"
                    value={manualBridgeUrl}
                    onChange={(e) => setManualBridgeUrl(e.target.value)}
                    placeholder="http://192.168.1.10:8765/command (اختياري)"
                    className="w-full rounded-lg border border-white/[0.1] bg-[#14181F] px-3 py-2 font-mono text-[11px] text-white focus:border-[#E60012] focus:outline-none"
                  />
                  {manualErr ? <p className="text-[11px] text-rose-400">{manualErr}</p> : null}
                  <button
                    type="submit"
                    className="min-h-[34px] w-full rounded-lg bg-[#E60012] text-xs font-semibold text-white"
                  >
                    حفظ واتصال
                  </button>
                </form>
              ) : null}

              <ul className="space-y-2">
                {devices.map((dev) => {
                  const selected = dev.id === activeDevice?.id;
                  return (
                    <li key={dev.id}>
                      <button
                        type="button"
                        onClick={() => handlePickDevice(dev)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-right transition-colors ${
                          selected
                            ? 'border-[#E60012]/55 bg-[#1B1418]'
                            : 'border-white/[0.08] bg-[#0E1014] hover:border-white/[0.2]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white">
                            <bdi>{dev.name}</bdi>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            <bdi dir="ltr" className="font-mono">{dev.ip}:{dev.port}</bdi>
                            <span aria-hidden="true"> · </span>
                            <span>{dev.source === 'simulator' ? 'محاكي' : dev.source === 'ssdp' ? 'SSDP' : dev.source === 'manual' ? 'يدوي' : 'شبكة'}</span>
                          </div>
                        </div>
                        {selected ? (
                          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : dev.requiresPin && !dev.paired ? (
                          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-amber-300">
                            <KeyRound className="h-3.5 w-3.5" />
                            إقران
                          </span>
                        ) : (
                          <span className="shrink-0 text-[11px] text-slate-400">اختيار</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {/* Quick Pairing PIN Modal */}
      {pairingTarget ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPairingTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-t-3xl border border-white/[0.1] bg-[#14181F] p-5 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-sm font-bold text-white">
                  إقران <bdi>{pairingTarget.name}</bdi>
                </h2>
                <p className="mt-1 text-xs text-slate-400">أدخل الرمز الظاهر على الشاشة.</p>
              </div>
              <button
                type="button"
                onClick={() => setPairingTarget(null)}
                aria-label="إغلاق"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmPair} className="mt-4 space-y-3">
              <input
                type="text"
                dir="ltr"
                autoFocus
                maxLength={8}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.toUpperCase());
                  setPinError(null);
                }}
                placeholder="A4F921"
                className="w-full rounded-xl border border-white/[0.12] bg-[#0E1014] px-3 py-2.5 text-center font-mono text-lg font-semibold tracking-[0.25em] text-white focus:border-[#E60012] focus:outline-none"
              />
              {pinError ? <p className="text-xs text-rose-400">{pinError}</p> : null}
              <button
                type="submit"
                disabled={pairingBusy}
                className="min-h-[38px] w-full rounded-lg bg-[#E60012] text-xs font-semibold text-white"
              >
                {pairingBusy ? 'جاري الإقران...' : 'تأكيد الاقتران'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
