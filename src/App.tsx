import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ButtonsSettingsPage } from './components/ButtonsSettingsPage';
import { HeaderBar } from './components/HeaderBar';
import { OfflineIndicator } from './components/InstallAppSection';
import { ModeAndTvBar } from './components/ModeAndTvBar';
import { RemoteControl } from './components/RemoteControl';
import { SignalEditModal } from './components/SignalEditModal';
import {
  DEFAULT_RESPONSE_SETTINGS,
  DEFAULT_SHARP_BUTTONS,
  INITIAL_TV_STATE,
} from './data/sharpButtons';
import type {
  AppView,
  ButtonSignalConfig,
  RemoteButtonConfig,
  ResponseSettings,
  SignalProtocol,
  TvDevice,
  TvState,
} from './types/remote';
import { playTactileClick, triggerHaptic } from './utils/feedback';
import type { TransmitMode } from './utils/irEncoder';
import {
  encodeNecHex,
  encodeSharp15Bit,
  transmitNativeIr,
} from './utils/irEncoder';
import {
  applyCommandToTvState,
  exportProfileJson,
  importProfileJson,
  mergeButtonPatch,
  resetSingleButton,
} from './utils/remoteEngine';
import { dispatchRemoteCommand, getInitialDevices } from './utils/tvClient';

const STORAGE_KEYS = {
  buttons: 'sharp_aquos_buttons_v1',
  devices: 'sharp_aquos_devices_v1',
  activeDeviceId: 'sharp_aquos_active_device_v1',
  settings: 'sharp_aquos_settings_v1',
  transmitMode: 'sharp_aquos_transmit_mode_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('remote');
  const [transmitMode, setTransmitMode] = useState<TransmitMode>(() =>
    readStorage<TransmitMode>(STORAGE_KEYS.transmitMode, 'wifi'),
  );
  const [buttons, setButtons] = useState<RemoteButtonConfig[]>(() =>
    readStorage(STORAGE_KEYS.buttons, DEFAULT_SHARP_BUTTONS),
  );
  const [devices, setDevices] = useState<TvDevice[]>(() => {
    const saved = readStorage<TvDevice[] | null>(STORAGE_KEYS.devices, null);
    return saved && saved.length > 0 ? saved : getInitialDevices();
  });
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(() => {
    const savedId = readStorage<string | null>(STORAGE_KEYS.activeDeviceId, null);
    return savedId ?? 'sim-sharp-65-living';
  });
  const [settings, setSettings] = useState<ResponseSettings>(() => ({
    ...DEFAULT_RESPONSE_SETTINGS,
    ...readStorage<Partial<ResponseSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const [tvState, setTvState] = useState<TvState>(INITIAL_TV_STATE);
  const [editingButton, setEditingButton] = useState<RemoteButtonConfig | null>(null);
  const [ledPulseId, setLedPulseId] = useState(0);
  const [toast, setToast] = useState<{ message: string; tone: 'ok' | 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === activeDeviceId) ?? devices[0] ?? null,
    [devices, activeDeviceId],
  );

  const customizedCount = useMemo(
    () => buttons.filter((b) => b.isCustomized).length,
    [buttons],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.transmitMode, JSON.stringify(transmitMode));
    } catch {
      // ignore
    }
  }, [transmitMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.buttons, JSON.stringify(buttons));
    } catch {
      // ignore
    }
  }, [buttons]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.devices, JSON.stringify(devices));
    } catch {
      // ignore
    }
  }, [devices]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.activeDeviceId, JSON.stringify(activeDeviceId));
    } catch {
      // ignore
    }
  }, [activeDeviceId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  const notify = useCallback((message: string, tone: 'ok' | 'info' | 'error' = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const handlePressButton = useCallback(
    async (button: RemoteButtonConfig) => {
      if (settings.soundEnabled) {
        playTactileClick(
          button.id === 'power'
            ? 'power'
            : button.id.startsWith('dpad_')
              ? 'dpad'
              : 'normal',
        );
      }
      if (settings.hapticsEnabled) {
        triggerHaptic(button.id === 'power' ? 18 : 10);
      }
      setLedPulseId((v) => v + 1);
      setTvState((prev) => applyCommandToTvState(prev, button, 1));

      if (button.signal.delayMs > 0) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, Math.min(2000, button.signal.delayMs)),
        );
      }

      if (transmitMode === 'ir') {
        const pulse =
          button.signal.protocol === 'ir_nec'
            ? encodeNecHex(button.signal.irNecHex, button.signal.repeatCount)
            : encodeSharp15Bit(
                button.signal.irSharpAddress,
                button.signal.irSharpCommand,
                button.signal.repeatCount,
              );
        const irResult = transmitNativeIr(pulse);
        notify(irResult.message, irResult.sent ? 'ok' : 'info');
        return;
      }

      const result = await dispatchRemoteCommand(
        activeDevice,
        button,
        settings.commandTimeoutMs,
      );
      if (!result.ok && result.detail) {
        notify(result.detail, 'error');
      }
    },
    [activeDevice, notify, settings, transmitMode],
  );

  // Fast keyboard shortcuts while on main remote page
  useEffect(() => {
    if (!settings.keyboardEnabled || activeView !== 'remote' || editingButton) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const matched = buttons.find(
        (btn) => btn.shortcutKey && btn.shortcutKey.toLowerCase() === e.key.toLowerCase(),
      );
      if (!matched) return;
      e.preventDefault();
      void handlePressButton(matched);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, buttons, editingButton, handlePressButton, settings.keyboardEnabled]);

  const handleQuickUpdateSignal = (id: string, patch: Partial<ButtonSignalConfig>) => {
    setButtons((prev) => mergeButtonPatch(prev, id, patch));
  };

  const handleSaveSignal = (id: string, signal: ButtonSignalConfig, labelAr: string) => {
    setButtons((prev) => mergeButtonPatch(prev, id, signal, labelAr));
    notify(`تم حفظ إشارة «${labelAr}»`, 'ok');
  };

  const handleResetSignal = (id: string) => {
    setButtons((prev) => resetSingleButton(prev, id));
    notify('تمت استعادة الإشارة الافتراضية للزر', 'info');
  };

  const handleResetAllSignals = () => {
    setButtons(DEFAULT_SHARP_BUTTONS.map((b) => structuredClone(b)));
    notify('تمت استعادة جميع إشارات ريموت شارب الافتراضية', 'info');
  };

  const handleBulkProtocol = (protocol: SignalProtocol) => {
    setButtons((prev) =>
      prev.map((btn) => ({
        ...btn,
        isCustomized: true,
        signal: { ...btn.signal, protocol },
      })),
    );
    notify('تم تطبيق البروتوكول على كل الأزرار', 'ok');
  };

  const handleMergeDiscovered = (found: TvDevice[]) => {
    setDevices((prev) => {
      const map = new Map(prev.map((d) => [d.ip, d]));
      for (const dev of found) {
        const existing = map.get(dev.ip);
        map.set(dev.ip, existing ? { ...existing, ...dev, paired: existing.paired } : dev);
      }
      return Array.from(map.values());
    });
  };

  const handleAddManualDevice = (device: TvDevice) => {
    setDevices((prev) => [device, ...prev]);
  };

  const handleMarkPaired = (id: string) => {
    setDevices((prev) => prev.map((d) => (d.id === id ? { ...d, paired: true } : d)));
  };

  const handleExportProfile = () => {
    const json = exportProfileJson({
      version: 1,
      name: 'ملف ريموت Sharp AQUOS 65"',
      tvModel: activeDevice?.model || 'Sharp 65" Android TV',
      exportedAt: new Date().toISOString(),
      buttons,
      macros: [],
      settings,
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sharp-aquos-65-remote-profile.json';
    link.click();
    URL.revokeObjectURL(url);
    notify('تم تصدير ملف الإشارات بنجاح', 'ok');
  };

  const handleImportProfile = (raw: string) => {
    const parsed = importProfileJson(raw);
    if (!parsed.ok || !parsed.profile) {
      notify(parsed.error || 'تعذّر استيراد الملف', 'error');
      return;
    }
    setButtons(parsed.profile.buttons);
    setSettings(parsed.profile.settings);
    notify(`تم استيراد «${parsed.profile.name}»`, 'ok');
  };

  return (
    <div className="min-h-screen bg-[#0E1014] text-slate-100">
      <HeaderBar
        activeView={activeView}
        onChangeView={setActiveView}
        transmitMode={transmitMode}
        activeTvName={activeDevice?.name || 'اختر الشاشة'}
        customizedCount={customizedCount}
      />

      <main className="mx-auto max-w-[1160px] px-4 pb-24 pt-5 sm:px-6 sm:pb-12 sm:pt-7">
        {activeView === 'remote' ? (
          <div className="flex flex-col items-center">
            <ModeAndTvBar
              transmitMode={transmitMode}
              onChangeMode={setTransmitMode}
              devices={devices}
              activeDevice={activeDevice}
              onSelectDevice={(dev) => setActiveDeviceId(dev.id)}
              onMergeDiscovered={handleMergeDiscovered}
              onAddManualDevice={handleAddManualDevice}
              onMarkPaired={handleMarkPaired}
              onNotify={notify}
            />

            <RemoteControl
              buttons={buttons}
              editMode={false}
              showToolbar={false}
              isTvPlaying={tvState.isPlaying}
              isTvMuted={tvState.muted}
              isRecording={tvState.isRecording}
              ledPulseId={ledPulseId}
              turboRepeatMs={settings.turboRepeatMs}
              showSignalCode={settings.showSignalCodeOnRemote}
              onPress={handlePressButton}
              onEditButton={setEditingButton}
              onToggleEditMode={() => setActiveView('settings')}
            />
          </div>
        ) : (
          <ButtonsSettingsPage
            buttons={buttons}
            settings={settings}
            onQuickUpdateSignal={handleQuickUpdateSignal}
            onOpenFullEditor={setEditingButton}
            onResetSingle={handleResetSignal}
            onResetAll={handleResetAllSignals}
            onTestFire={handlePressButton}
            onBulkProtocol={handleBulkProtocol}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onExportProfile={handleExportProfile}
            onImportProfile={handleImportProfile}
          />
        )}
      </main>

      <SignalEditModal
        button={editingButton}
        onClose={() => setEditingButton(null)}
        onSave={handleSaveSignal}
        onReset={handleResetSignal}
        onTestFire={handlePressButton}
      />

      <OfflineIndicator />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 left-1/2 z-50 -translate-x-1/2 max-w-[92vw] truncate rounded-xl border px-4 py-2 text-xs font-medium shadow-xl backdrop-blur-md sm:bottom-6 ${
            toast.tone === 'error'
              ? 'border-rose-500/40 bg-[#261216]/95 text-rose-100'
              : toast.tone === 'ok'
                ? 'border-emerald-500/40 bg-[#11221B]/95 text-emerald-100'
                : 'border-white/[0.14] bg-[#181C22]/95 text-slate-100'
          }`}
        >
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}
