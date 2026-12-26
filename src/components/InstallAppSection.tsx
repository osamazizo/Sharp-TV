import { useState } from 'react';
import { Copy, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

const CAPACITOR_COMMANDS = `npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Sharp Remote" "com.sharp.aquos.remote" --web-dir dist
npm run build
npx cap add android
npx cap sync android
# Build and sign the APK in Android Studio (requires Android SDK / Java):
npx cap open android`;

interface InstallAppSectionProps {
  onNotify: (message: string, tone?: 'ok' | 'info' | 'error') => void;
}

export function InstallAppSection({ onNotify }: InstallAppSectionProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showSteps, setShowSteps] = useState(false);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onNotify('تم تثبيت التطبيق على جهازك بنجاح', 'ok');
      }
      return;
    }
    setShowSteps((prev) => !prev);
  };

  const handleCopyCommands = async () => {
    try {
      await navigator.clipboard.writeText(CAPACITOR_COMMANDS);
      onNotify('تم نسخ أوامر إنشاء APK عبر Capacitor', 'ok');
    } catch {
      onNotify('تعذّر النسخ تلقائيًا، حدّد الأوامر وانسخها يدويًا', 'error');
    }
  };

  return (
    <section
      aria-label="تثبيت التطبيق وتصدير APK"
      className="space-y-4 rounded-xl border border-white/[0.1] bg-[#14181F] p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Smartphone className="h-4 w-4 text-[#E60012]" />
            <span>تثبيت التطبيق على أندرويد وتصدير APK</span>
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            التطبيق مجهّز بالكامل كـ <bdi dir="ltr" className="font-mono">PWA</bdi> بأيقونات أندرويد (192 / 512 / Maskable) ووضع العمل بدون إنترنت. لا يمكن توقيع ملف <bdi dir="ltr" className="font-mono">.apk</bdi> مباشرة داخل بيئة المتصفح السحابية لعدم توفر Android SDK، لكن يمكنك تثبيته فورًا الآن أو تحويله إلى APK بخطوة واحدة.
          </p>
        </div>

        {isInstalled ? (
          <span className="shrink-0 text-xs font-medium text-emerald-400">
            مثبّت كتطبيق على هذا الجهاز
          </span>
        ) : (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#E60012] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C90010]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {isInstallable
                ? 'تثبيت التطبيق الآن'
                : isIOS
                  ? 'طريقة التثبيت على iPhone'
                  : 'طريقة التثبيت على Android'}
            </span>
          </button>
        )}
      </div>

      {showSteps && !isInstalled ? (
        <div className="rounded-lg border border-white/[0.08] bg-[#0E1014] p-3.5 text-xs leading-relaxed text-slate-300">
          {isIOS ? (
            <p>
              على iPhone / iPad في متصفح Safari: اضغط زر <strong>مشاركة (Share)</strong> ثم اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
            </p>
          ) : (
            <p>
              على Android في متصفح Chrome: اضغط قائمة النقاط الثلاث <strong>⋮</strong> ثم اختر <strong>تثبيت التطبيق (Install app)</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong> ليظهر كـ تطبيق مستقل بملء الشاشة.
            </p>
          )}
        </div>
      ) : null}

      <div className="border-t border-white/[0.08] pt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-200">
              إنشاء ملف APK جاهز للتثبيت (طريقتان)
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              أسرع طريقة: انشر التطبيق (Publish)، ثم الصق الرابط في موقع <bdi dir="ltr" className="font-mono text-slate-200">pwabuilder.com</bdi> لتحميل ملف APK موقّع فورًا — أو استخدم أوامر Capacitor محليًا:
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCommands}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1C212A] px-3 py-1 text-xs font-medium text-slate-200 hover:bg-[#252C38]"
          >
            <Copy className="h-3 w-3" />
            <span>نسخ الأوامر</span>
          </button>
        </div>
        <pre
          dir="ltr"
          className="overflow-x-auto rounded-lg border border-white/[0.07] bg-[#0B0D11] p-3 font-mono text-[11px] leading-relaxed text-slate-300"
        >
          {CAPACITOR_COMMANDS}
        </pre>
      </div>
    </section>
  );
}

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else {
            setShowIOSGuide(true);
          }
        }}
        className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-[#181C22] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-[#222832] hover:text-white"
      >
        <Download className="h-3.5 w-3.5 text-[#E60012]" />
        <span>{isInstallable ? 'تثبيت التطبيق' : 'تثبيت iOS'}</span>
      </button>

      {showIOSGuide ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIOSGuide(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-white/[0.1] bg-[#14181F] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">التثبيت على iPhone / iPad</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="إغلاق"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
              1. اضغط على زر <strong>مشاركة (Share)</strong> في شريط Safari.
              <br />
              2. مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 min-h-[38px] w-full rounded-lg bg-[#E60012] text-xs font-semibold text-white"
            >
              حسنًا
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 end-4 z-40 inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-[#231B0E]/95 px-3 py-1.5 text-xs font-medium text-amber-200 shadow-lg md:bottom-5"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>وضع عدم الاتصال — الإعدادات والأزرار محفوظة محليًا</span>
    </div>
  );
}
