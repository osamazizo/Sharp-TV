import { SIMULATOR_TV_DEVICES } from '../data/sharpButtons';
import type {
  CommandDispatchResult,
  DiscoveryResponse,
  RemoteButtonConfig,
  TvDevice,
} from '../types/remote';
import { formatSignalPreview, isSafeHttpUrl } from './remoteEngine';

export async function discoverNetworkTvs(timeoutMs = 2800): Promise<DiscoveryResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs + 1500);
  const started = performance.now();

  try {
    const res = await fetch('/api/tv/discover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeoutMs }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as DiscoveryResponse;
    return data;
  } catch {
    return {
      ok: true,
      environment: 'cloud_isolated',
      subnets: [],
      scanDurationMs: Math.round(performance.now() - started),
      devices: [],
      message: 'تعذّر الوصول لخدمة المسح المحلي حاليًا؛ يمكنك اختيار شاشة المحاكاة أو إضافة عنوان IP يدويًا.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function pingTvDevice(device: TvDevice, timeoutMs = 1500): Promise<{
  ok: boolean;
  reachable: boolean;
  latencyMs: number;
  message: string;
}> {
  const started = performance.now();

  if (device.protocol === 'simulator' || device.source === 'simulator') {
    await new Promise((r) => window.setTimeout(r, 40));
    return {
      ok: true,
      reachable: true,
      latencyMs: Math.max(1, Math.round(performance.now() - started - 38)),
      message: 'استجابة فورية من المحاكي التفاعلي',
    };
  }

  // Try direct browser LAN bridge first if configured (fastest zero-cloud-hop path)
  if (device.bridgeUrl && isSafeHttpUrl(device.bridgeUrl)) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const healthUrl = new URL(device.bridgeUrl);
      healthUrl.pathname = '/health';
      await fetch(healthUrl.toString(), {
        method: 'GET',
        signal: controller.signal,
        mode: 'no-cors',
      });
      return {
        ok: true,
        reachable: true,
        latencyMs: Math.round(performance.now() - started),
        message: 'تم الوصول للجسر المحلي عبر الواي فاي',
      };
    } catch {
      // Fall through to backend ping check
    } finally {
      window.clearTimeout(timer);
    }
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs + 500);
  try {
    const res = await fetch('/api/tv/ping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: device.ip, port: device.port }),
      signal: controller.signal,
    });
    const data = (await res.json()) as {
      ok: boolean;
      reachable: boolean;
      latencyMs?: number;
      message?: string;
    };
    return {
      ok: Boolean(data.ok),
      reachable: Boolean(data.reachable),
      latencyMs: data.latencyMs ?? Math.round(performance.now() - started),
      message: data.message ?? (data.reachable ? 'الشاشة تستجيب' : 'لا يوجد رد من الشاشة'),
    };
  } catch {
    return {
      ok: false,
      reachable: false,
      latencyMs: Math.round(performance.now() - started),
      message: 'انتهى وقت الاتصال — تأكد أن الشاشة والجوال على نفس الواي فاي',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function dispatchRemoteCommand(
  device: TvDevice | null,
  button: RemoteButtonConfig,
  timeoutMs = 1200,
): Promise<CommandDispatchResult> {
  const started = performance.now();
  const payload = formatSignalPreview(button);

  // Instant simulator path (sub-2ms tactile response)
  if (!device || device.protocol === 'simulator' || device.source === 'simulator') {
    const elapsed = Math.max(1, Math.round((performance.now() - started) * 10) / 10);
    return {
      ok: true,
      status: 'simulated',
      responseMs: elapsed,
      payload,
      detail: device ? device.name : 'محاكاة محلية',
    };
  }

  // Custom button HTTP signal directly from browser when same-LAN URL is configured
  if (button.signal.protocol === 'http' && button.signal.httpUrl && isSafeHttpUrl(button.signal.httpUrl)) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      await fetch(button.signal.httpUrl, {
        method: button.signal.httpMethod,
        headers:
          button.signal.httpMethod === 'POST'
            ? { 'Content-Type': 'application/json' }
            : undefined,
        body: button.signal.httpMethod === 'POST' ? button.signal.httpBody : undefined,
        signal: controller.signal,
      });
      return {
        ok: true,
        status: 'sent',
        responseMs: Math.round(performance.now() - started),
        payload,
      };
    } catch {
      return {
        ok: false,
        status: 'error',
        responseMs: Math.round(performance.now() - started),
        payload,
        detail: 'تعذّر إرسال طلب HTTP مباشرة — تأكد من عنوان الجسر المحلي',
      };
    } finally {
      window.clearTimeout(timer);
    }
  }

  // Fast direct LAN bridge dispatch (no cloud round-trip when used on home Wi-Fi)
  if (device.bridgeUrl && isSafeHttpUrl(device.bridgeUrl)) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(device.bridgeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ip: device.ip,
          port: device.port,
          buttonId: button.id,
          signal: button.signal,
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return {
        ok: true,
        status: 'sent',
        responseMs: Math.round(performance.now() - started),
        payload,
        detail: `أُرسل إلى ${device.ip}`,
      };
    } catch {
      return {
        ok: false,
        status: 'error',
        responseMs: Math.round(performance.now() - started),
        payload,
        detail: 'الجسر المحلي غير مستجيب — تحقق من تشغيله على شبكة الواي فاي',
      };
    } finally {
      window.clearTimeout(timer);
    }
  }

  // Fallback to backend proxy route
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs + 400);
  try {
    const res = await fetch('/api/tv/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device: {
          ip: device.ip,
          port: device.port,
          protocol: device.protocol,
        },
        buttonId: button.id,
        signal: button.signal,
      }),
      signal: controller.signal,
    });
    const data = (await res.json()) as { ok: boolean; detail?: string; responseMs?: number };
    return {
      ok: Boolean(data.ok),
      status: data.ok ? 'sent' : 'error',
      responseMs: data.responseMs ?? Math.round(performance.now() - started),
      payload,
      detail: data.detail,
    };
  } catch {
    return {
      ok: false,
      status: 'error',
      responseMs: Math.round(performance.now() - started),
      payload,
      detail: 'تعذّر الوصول للشاشة من الخادم — فعّل الجسر المحلي أو استخدم وضع المحاكاة',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function getInitialDevices(): TvDevice[] {
  return SIMULATOR_TV_DEVICES.map((d) => ({ ...d, lastSeen: new Date().toISOString() }));
}
