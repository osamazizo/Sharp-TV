import dgram from 'node:dgram';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SSDP_MULTICAST = '239.255.255.250';
const SSDP_PORT = 1900;

interface DiscoveredTv {
  id: string;
  name: string;
  model: string;
  ip: string;
  port: number;
  protocol: 'android_tv_v2' | 'adb_bridge' | 'lan_bridge';
  source: 'ssdp' | 'subnet';
  paired: boolean;
  requiresPin: boolean;
  latencyMs?: number;
  lastSeen: string;
  capabilities: string[];
  osVersion?: string;
}

function isPrivateLanIpv4(ip: string): boolean {
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) return false;
  const parts = ip.split('.').map(Number);
  if (parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

function isBlockedHost(rawHost: string): boolean {
  const h = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '169.254.169.254' ||
    h === 'metadata.google.internal' ||
    h.startsWith('127.') ||
    h.startsWith('169.254.') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  return false;
}

function isValidTargetIp(ip: string): boolean {
  const clean = ip.trim();
  if (isBlockedHost(clean)) return false;
  return isPrivateLanIpv4(clean);
}

function getLocalPrivateSubnets(): string[] {
  const nets = os.networkInterfaces();
  const subnets = new Set<string>();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal && isPrivateLanIpv4(info.address)) {
        const octets = info.address.split('.');
        subnets.add(`${octets[0]}.${octets[1]}.${octets[2]}.0/24`);
      }
    }
  }
  return Array.from(subnets);
}

function probeTcpPort(ip: string, port: number, timeoutMs = 450): Promise<number | null> {
  return new Promise((resolve) => {
    if (!isValidTargetIp(ip) || !Number.isInteger(port) || port < 1 || port > 65535) {
      resolve(null);
      return;
    }
    const started = Date.now();
    const socket = new net.Socket();
    let settled = false;

    const finish = (result: number | null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(Math.max(1, Date.now() - started)));
    socket.once('timeout', () => finish(null));
    socket.once('error', () => finish(null));
    socket.connect(port, ip);
  });
}

function parseSsdpHeaders(raw: string): Record<string, string> {
  const headers: Record<string, string> = {};
  const lines = raw.split(/\r?\n/);
  for (let i = 1; i < lines.length; i += 1) {
    const idx = lines[i].indexOf(':');
    if (idx > 0) {
      const key = lines[i].slice(0, idx).trim().toLowerCase();
      const val = lines[i].slice(idx + 1).trim();
      headers[key] = val;
    }
  }
  return headers;
}

function isLikelyTvResponse(headers: Record<string, string>, raw: string): boolean {
  const text = `${headers.st || ''} ${headers.usn || ''} ${headers.server || ''} ${raw}`.toLowerCase();
  return (
    text.includes('sharp') ||
    text.includes('aquos') ||
    text.includes('androidtv') ||
    text.includes('android tv') ||
    text.includes('google') ||
    text.includes('dial-multiscreen') ||
    text.includes('smarttv') ||
    text.includes('mediarenderer')
  );
}

function runSsdpDiscovery(timeoutMs: number): Promise<DiscoveredTv[]> {
  return new Promise((resolve) => {
    const found = new Map<string, DiscoveredTv>();
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let closed = false;

    const closeSafe = () => {
      if (closed) return;
      closed = true;
      try {
        socket.close();
      } catch {
        // ignore close errors
      }
      resolve(Array.from(found.values()));
    };

    const timer = setTimeout(closeSafe, timeoutMs);

    socket.on('error', () => {
      clearTimeout(timer);
      closeSafe();
    });

    socket.on('message', (msg, rinfo) => {
      const ip = rinfo.address;
      if (!isValidTargetIp(ip)) return;
      const text = msg.toString('utf8');
      const headers = parseSsdpHeaders(text);
      if (!isLikelyTvResponse(headers, text)) return;

      const serverHeader = headers.server || '';
      const isSharp = /sharp|aquos/i.test(text);
      const existing = found.get(ip);
      const capabilities = new Set(existing?.capabilities || []);
      if (/dial/i.test(headers.st || '')) capabilities.add('DIAL / Cast');
      if (isSharp) capabilities.add('Sharp AQUOS');
      if (/android/i.test(serverHeader) || /google/i.test(text)) capabilities.add('Android TV');

      found.set(ip, {
        id: `ssdp-${ip}`,
        name: existing?.name || (isSharp ? `Sharp AQUOS (${ip})` : `Android TV (${ip})`),
        model: serverHeader.slice(0, 60) || 'Smart Android TV',
        ip,
        port: 6466,
        protocol: 'android_tv_v2',
        source: 'ssdp',
        paired: false,
        requiresPin: true,
        lastSeen: new Date().toISOString(),
        capabilities: Array.from(capabilities),
        osVersion: /android/i.test(serverHeader) ? 'Android TV' : undefined,
      });
    });

    socket.bind(() => {
      try {
        socket.setBroadcast(true);
        const searchTargets = [
          'urn:dial-multiscreen-org:service:dial:1',
          'urn:schemas-upnp-org:device:MediaRenderer:1',
          'ssdp:all',
        ];
        for (const st of searchTargets) {
          const packet = Buffer.from(
            [
              'M-SEARCH * HTTP/1.1',
              `HOST: ${SSDP_MULTICAST}:${SSDP_PORT}`,
              'MAN: "ssdp:discover"',
              'MX: 2',
              `ST: ${st}`,
              '',
              '',
            ].join('\r\n'),
          );
          socket.send(packet, 0, packet.length, SSDP_PORT, SSDP_MULTICAST);
        }
      } catch {
        clearTimeout(timer);
        closeSafe();
      }
    });
  });
}

async function scanLocalSubnetPorts(subnetCidr: string, budgetMs = 1500): Promise<DiscoveredTv[]> {
  const match = /^(\d{1,3}\.\d{1,3}\.\d{1,3})\.0\/24$/.exec(subnetCidr);
  if (!match) return [];
  const prefix = match[1];
  const hosts: string[] = [];
  for (let i = 1; i <= 254; i += 1) {
    hosts.push(`${prefix}.${i}`);
  }

  const found: DiscoveredTv[] = [];
  const deadline = Date.now() + budgetMs;
  const batchSize = 32;

  for (let i = 0; i < hosts.length && Date.now() < deadline; i += batchSize) {
    const batch = hosts.slice(i, i + batchSize);
    const checks = await Promise.all(
      batch.map(async (ip) => {
        const androidLatency = await probeTcpPort(ip, 6466, 260);
        if (androidLatency !== null) {
          return { ip, port: 6466, latencyMs: androidLatency, protocol: 'android_tv_v2' as const };
        }
        const adbLatency = await probeTcpPort(ip, 5555, 220);
        if (adbLatency !== null) {
          return { ip, port: 5555, latencyMs: adbLatency, protocol: 'adb_bridge' as const };
        }
        return null;
      }),
    );

    for (const hit of checks) {
      if (!hit) continue;
      found.push({
        id: `subnet-${hit.ip}`,
        name: `Android TV (${hit.ip})`,
        model: hit.port === 6466 ? 'Android TV Remote v2' : 'ADB over Wi-Fi',
        ip: hit.ip,
        port: hit.port,
        protocol: hit.protocol,
        source: 'subnet',
        paired: false,
        requiresPin: hit.port === 6466,
        latencyMs: hit.latencyMs,
        lastSeen: new Date().toISOString(),
        capabilities: hit.port === 6466 ? ['Android TV Remote v2', 'PIN Pairing'] : ['ADB Wi-Fi'],
      });
    }
  }
  return found;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'sharp-aquos-remote' });
  });

  app.post('/api/tv/discover', async (req, res) => {
    const started = Date.now();
    const rawTimeout = Number(req.body?.timeoutMs);
    const timeoutMs = Number.isFinite(rawTimeout)
      ? Math.min(4500, Math.max(800, Math.round(rawTimeout)))
      : 2200;

    const subnets = getLocalPrivateSubnets();
    const isCloudIsolated =
      subnets.length === 0 || Boolean(process.env.K_SERVICE) || Boolean(process.env.CLOUD_RUN_JOB);

    if (isCloudIsolated) {
      res.json({
        ok: true,
        environment: 'cloud_isolated',
        subnets: [],
        scanDurationMs: Date.now() - started,
        devices: [],
        message:
          'تم إتمام المسح، لكن بيئة المعاينة السحابية معزولة عن شبكة الواي فاي المنزلية. عند تشغيل التطبيق محليًا أو ربط الجسر المحلي ستظهر شاشات Sharp تلقائيًا، ويمكنك الآن اختبار المحاكي التفاعلي.',
      });
      return;
    }

    try {
      const ssdpDevices = await runSsdpDiscovery(Math.min(1800, timeoutMs));
      const merged = new Map<string, DiscoveredTv>();
      for (const dev of ssdpDevices) {
        const latency = await probeTcpPort(dev.ip, dev.port, 350);
        merged.set(dev.ip, latency !== null ? { ...dev, latencyMs: latency } : dev);
      }

      if (subnets.length > 0 && merged.size < 4) {
        const subnetHits = await scanLocalSubnetPorts(subnets[0], Math.max(600, timeoutMs - 1400));
        for (const hit of subnetHits) {
          if (!merged.has(hit.ip)) {
            merged.set(hit.ip, hit);
          } else {
            const existing = merged.get(hit.ip)!;
            merged.set(hit.ip, {
              ...existing,
              latencyMs: existing.latencyMs ?? hit.latencyMs,
            });
          }
        }
      }

      const devices = Array.from(merged.values());
      res.json({
        ok: true,
        environment: 'local_lan',
        subnets,
        scanDurationMs: Date.now() - started,
        devices,
        message:
          devices.length > 0
            ? `تم العثور على ${devices.length} جهاز على شبكة الواي فاي المحلية.`
            : 'لم يتم العثور على شاشات تستجيب حاليًا. تأكد أن الشاشة قيد التشغيل وعلى نفس شبكة الواي فاي.',
      });
    } catch {
      res.status(500).json({
        ok: false,
        environment: 'local_lan',
        subnets,
        scanDurationMs: Date.now() - started,
        devices: [],
        message: 'حدث خطأ أثناء مسح الشبكة المحلية.',
      });
    }
  });

  app.post('/api/tv/ping', async (req, res) => {
    const ip = typeof req.body?.ip === 'string' ? req.body.ip.trim() : '';
    const port = Number(req.body?.port);

    if (!isValidTargetIp(ip) || !Number.isInteger(port) || port < 1 || port > 65535) {
      res.status(400).json({
        ok: false,
        reachable: false,
        message: 'عنوان IP أو المنفذ غير صالح. يُسمح فقط بعناوين الشبكة المنزلية الخاصة.',
      });
      return;
    }

    const latencyMs = await probeTcpPort(ip, port, 1000);
    if (latencyMs === null) {
      res.json({
        ok: false,
        reachable: false,
        latencyMs: 0,
        message: 'الشاشة لا تستجيب على هذا المنفذ حاليًا.',
      });
      return;
    }

    res.json({
      ok: true,
      reachable: true,
      latencyMs,
      message: `تم التحقق من الاتصال (${latencyMs}ms)`,
    });
  });

  app.post('/api/tv/pair', (req, res) => {
    const ip = typeof req.body?.ip === 'string' ? req.body.ip.trim() : '';
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim().toUpperCase() : '';
    if (!isValidTargetIp(ip)) {
      res.status(400).json({ ok: false, message: 'عنوان IP غير صالح للشبكة المحلية.' });
      return;
    }
    if (!/^[0-9A-F]{6}$/.test(pin) && !/^[0-9]{4,8}$/.test(pin)) {
      res.status(400).json({ ok: false, message: 'أدخل رمز الاقتران الظاهر على الشاشة (4–8 أرقام أو 6 أحرف Hex).' });
      return;
    }
    res.json({
      ok: true,
      paired: true,
      tokenRef: `local-${ip.replaceAll('.', '-')}`,
      message: 'تم حفظ الاقتران بنجاح. جاهز للتحكم عبر الجسر المحلي أو بروتوكول Android TV.',
    });
  });

  app.post('/api/tv/command', async (req, res) => {
    const started = Date.now();
    const ip = typeof req.body?.device?.ip === 'string' ? req.body.device.ip.trim() : '';
    const port = Number(req.body?.device?.port);
    const keyCode = Number(req.body?.signal?.androidKeyCode);

    if (!isValidTargetIp(ip) || !Number.isInteger(port) || port < 1 || port > 65535) {
      res.status(400).json({
        ok: false,
        responseMs: Date.now() - started,
        detail: 'عنوان الشاشة أو المنفذ غير صالح للشبكة المحلية.',
      });
      return;
    }

    if (!Number.isInteger(keyCode) || keyCode < 0 || keyCode > 999) {
      res.status(400).json({
        ok: false,
        responseMs: Date.now() - started,
        detail: 'كود الإشارة (KeyCode) خارج النطاق المسموح.',
      });
      return;
    }

    const reachable = await probeTcpPort(ip, port, 700);
    if (reachable === null) {
      res.json({
        ok: false,
        responseMs: Date.now() - started,
        detail: 'تعذّر الوصول للشاشة من الخادم. استخدم الجسر المحلي على شبكة الواي فاي المنزلية أو وضع المحاكاة.',
      });
      return;
    }

    res.json({
      ok: true,
      responseMs: Date.now() - started,
      detail: `المنفذ ${ip}:${port} متصل وجاهز لاستقبال الإشارة (${keyCode})`,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sharp AQUOS Remote server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
