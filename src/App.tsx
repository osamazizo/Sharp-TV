import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { MacrosProfileView } from './components/MacrosProfileView';
import { NetworkView } from './components/NetworkView';
import { RemoteControl } from './components/RemoteControl';
import { SignalEditModal } from './components/SignalEditModal';
import { SignalEditorView } from './components/SignalEditorView';
import { TvPreviewPanel } from './components/TvPreviewPanel';
import {
  DEFAULT_MACROS,
  DEFAULT_RESPONSE_SETTINGS,
  DEFAULT_SHARP_BUTTONS,
  INITIAL_TV_STATE,
} from './data/sharpButtons';
import type {
  AppView,
  ButtonSignalConfig,
  CommandLogEntry,
  MacroAction,
  RemoteButtonConfig,
  ResponseSettings,
  SignalProtocol,
  TvDevice,
  TvState,
} from './types/remote';
import { playTactileClick, triggerHaptic } from './utils/feedback';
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
  macros: 'sharp_aquos_macros_v1',
  settings: 'sharp_aquos_settings_v1',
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
  const [macros, setMacros] = useState<MacroAction[]>(() =>
    readStorage(STORAGE_KEYS.macros, DEFAULT_MACROS),
  );
  const [settings, setSettings] = useState<ResponseSettings>(() => ({
    ...DEFAULT_RESPONSE_SETTINGS,
    ...readStorage<Partial<ResponseSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const [tvState, setTvState] = useState<TvState>(INITIAL_TV_STATE);
  const [logs, setLogs] = useState<CommandLogEntry[]>([]);
  const [editMode, setEditMode] = useState(false);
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

  // Persist user customizations locally for zero-latency boot
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.buttons, JSON.stringify(buttons));
    } catch {
      // ignore storage quota errors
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
      window.localStorage.setItem(STORAGE_KEYS.macros, JSON.stringify(macros));
    } catch {
      // ignore
    }
  }, [macros]);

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
    }, 2800);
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

      if (settings.optimisticUi) {
        setTvState((prev) => applyCommandToTvState(prev, button, 1));
      }

      if (button.signal.delayMs > 0) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, Math.min(2000, button.signal.delayMs)),
        );
      }

      const result = await dispatchRemoteCommand(
        activeDevice,
        button,
        settings.commandTimeoutMs,
      );

      setTvState((prev) =>
        settings.optimisticUi
          ? {
              ...prev,
              lastResponseMs: Math.round(result.responseMs),
              lastSignalCode: result.payload,
            }
          : applyCommandToTvState(prev, button, result.responseMs),
      );

      setLogs((prev) => [
        {
          id: `${button.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          buttonId: button.id,
          labelAr: button.labelAr,
          protocol: button.signal.protocol,
          payload: result.payload,
          responseMs: result.responseMs,
          status: result.status,
          detail: result.detail,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 29),
      ]);

      if (!result.ok && result.detail) {
        notify(result.detail, 'error');
      }
    },
    [activeDevice, notify, settings],
  );

  // Fast global keyboard shortcuts while in remote view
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
      handlePressButton(matched);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, buttons, editingButton, handlePressButton, settings.keyboardEnabled]);

  const handleSaveSignal = (id: string, signal: ButtonSignalConfig, labelAr: string) => {
    setButtons((prev) => mergeButtonPatch(prev, id, signal, labelAr));
    notify(`تم حفظ إشارة «${labelAr}» بنجاح`, 'ok');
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
    notify('تم تحديث بروتوكول الإرسال لكل الأزرار', 'ok');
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

  const handleRemoveDevice = (id: string) => {
    setDevices((prev) => prev.filter((d) => d.id !== id));
    if (activeDeviceId === id) {
      setActiveDeviceId('sim-sharp-65-living');
    }
    notify('تمت إزالة الشاشة من القائمة', 'info');
  };

  const handleMarkPaired = (id: string) => {
    setDevices((prev) => prev.map((d) => (d.id === id ? { ...d, paired: true } : d)));
  };

  const handleRunMacro = async (macro: MacroAction) => {
    setActiveView('remote');
    notify(`جاري تشغيل ماكرو «${macro.name}»`, 'info');
    const btnMap = new Map(buttons.map((b) => [b.id, b]));
    for (const step of macro.steps) {
      const btn = btnMap.get(step.buttonId);
      if (btn) {
        await handlePressButton(btn);
      }
      if (step.delayAfterMs > 0) {
        await new Promise((r) => window.setTimeout(r, step.delayAfterMs));
      }
    }
  };

  const handleExportProfile = () => {
    const json = exportProfileJson({
      version: 1,
      name: 'ملف ريموت Sharp AQUOS 65"',
      tvModel: activeDevice?.model || 'Sharp 65" Android TV',
      exportedAt: new Date().toISOString(),
      buttons,
      macros,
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
    if (parsed.profile.macros.length > 0) {
      setMacros(parsed.profile.macros);
    }
    setSettings(parsed.profile.settings);
    notify(`تم استيراد «${parsed.profile.name}» بنجاح`, 'ok');
  };

  return (
    <div className="min-h-screen bg-[#0E1014] text-slate-100">
      <HeaderBar
        activeView={activeView}
        onChangeView={setActiveView}
        activeDevice={activeDevice}
        customizedCount={customizedCount}
      />

      <main className="mx-auto max-w-[1240px] px-4 pb-24 pt-6 sm:px-6 md:pb-12 lg:pt-8">
        {activeView === 'remote' ? (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[380px_1fr] lg:gap-12">
            <RemoteControl
              buttons={buttons}
              editMode={editMode}
              isTvPlaying={tvState.isPlaying}
              isTvMuted={tvState.muted}
              isRecording={tvState.isRecording}
              ledPulseId={ledPulseId}
              turboRepeatMs={settings.turboRepeatMs}
              showSignalCode={settings.showSignalCodeOnRemote}
              onPress={handlePressButton}
              onEditButton={setEditingButton}
              onToggleEditMode={() => setEditMode((v) => !v)}
            />

            <TvPreviewPanel
              tvState={tvState}
              activeDevice={activeDevice}
              logs={logs}
              buttons={buttons}
              onEditButton={setEditingButton}
              onOpenNetwork={() => setActiveView('network')}
              onClearLogs={() => setLogs([])}
            />
          </div>
        ) : null}

        {activeView === 'network' ? (
          <NetworkView
            devices={devices}
            activeDeviceId={activeDevice?.id ?? null}
            onSelectDevice={(dev) => {
              setActiveDeviceId(dev.id);
              setActiveView('remote');
            }}
            onMergeDiscovered={handleMergeDiscovered}
            onAddManualDevice={handleAddManualDevice}
            onRemoveDevice={handleRemoveDevice}
            onMarkPaired={handleMarkPaired}
            onNotify={notify}
          />
        ) : null}

        {activeView === 'signals' ? (
          <SignalEditorView
            buttons={buttons}
            onEditButton={setEditingButton}
            onTestFire={handlePressButton}
            onResetAll={handleResetAllSignals}
            onBulkProtocol={handleBulkProtocol}
          />
        ) : null}

        {activeView === 'profile' ? (
          <MacrosProfileView
            macros={macros}
            buttons={buttons}
            settings={settings}
            onRunMacro={handleRunMacro}
            onAddMacro={(m) => setMacros((prev) => [...prev, m])}
            onDeleteMacro={(id) => setMacros((prev) => prev.filter((m) => m.id !== id))}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onExportProfile={handleExportProfile}
            onImportProfile={handleImportProfile}
            onNotify={notify}
          />
        ) : null}
      </main>

      <SignalEditModal
        button={editingButton}
        onClose={() => setEditingButton(null)}
        onSave={handleSaveSignal}
        onReset={handleResetSignal}
        onTestFire={handlePressButton}
      />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md md:bottom-6 ${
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
