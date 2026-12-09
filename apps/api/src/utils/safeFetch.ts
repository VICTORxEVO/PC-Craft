import dns from 'node:dns/promises';
import net from 'node:net';

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_REDIRECTS = 3;

function normalizeHostname(hostname: string): string {
  const lower = hostname.trim().toLowerCase();
  return lower.startsWith('[') && lower.endsWith(']')
    ? lower.slice(1, -1)
    : lower;
}

export function isSameSiteHost(candidateUrl: string, baseUrl: string): boolean {
  try {
    const a = normalizeHostname(new URL(candidateUrl).hostname).replace(/^www\./, '');
    const b = normalizeHostname(new URL(baseUrl).hostname).replace(/^www\./, '');
    return a.length > 0 && a === b;
  } catch {
    return false;
  }
}

function parseIpv4(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    num = (num << 8) | n;
  }
  return num >>> 0;
}

function inCidr4(ipNum: number, base: string, prefixLen: number): boolean {
  const baseNum = parseIpv4(base);
  if (baseNum === null) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipNum & mask) === (baseNum & mask);
}

function isBlockedIpv4(ip: string): boolean {
  const num = parseIpv4(ip);
  if (num === null) return true;
  return (
    inCidr4(num, '0.0.0.0', 8) ||
    inCidr4(num, '10.0.0.0', 8) ||
    inCidr4(num, '100.64.0.0', 10) ||
    inCidr4(num, '127.0.0.0', 8) ||
    inCidr4(num, '169.254.0.0', 16) ||
    inCidr4(num, '172.16.0.0', 12) ||
    inCidr4(num, '192.0.0.0', 24) ||
    inCidr4(num, '192.0.2.0', 24) ||
    inCidr4(num, '192.88.99.0', 24) ||
    inCidr4(num, '192.168.0.0', 16) ||
    inCidr4(num, '198.18.0.0', 15) ||
    inCidr4(num, '198.51.100.0', 24) ||
    inCidr4(num, '203.0.113.0', 24) ||
    inCidr4(num, '224.0.0.0', 4) ||
    inCidr4(num, '240.0.0.0', 4)
  );
}

function isBlockedIp(ip: string): boolean {
  const normalized = normalizeHostname(ip).split('%')[0] ?? '';
  const family = net.isIP(normalized);
  if (family === 4) {
    return isBlockedIpv4(normalized);
  }
  if (family === 6) {
    const lower = normalized.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (lower.startsWith('::ffff:')) {
      const rest = lower.slice(7);
      if (net.isIP(rest) === 4) {
        return isBlockedIpv4(rest);
      }
      const hexParts = rest.split(':');
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0] ?? '', 16);
        const lo = parseInt(hexParts[1] ?? '', 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isBlockedIpv4(ipv4);
        }
      }
    }
    // fc00::/7 (ULA: fc00..fdff), fe80::/10 (link-local: fe80..febf), ff00::/8 (multicast)
    const firstHextetStr = lower.split(':')[0] || '0';
    const firstHextet = parseInt(firstHextetStr, 16);
    if (!Number.isNaN(firstHextet)) {
      if ((firstHextet & 0xfe00) === 0xfc00) return true;
      if ((firstHextet & 0xffc0) === 0xfe80) return true;
      if ((firstHextet & 0xff00) === 0xff00) return true;
    }
    return false;
  }
  return true;
}

export async function assertSafeExternalUrl(
  rawUrl: string,
  options?: { allowedBaseUrl?: string }
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid external URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Disallowed URL scheme: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials in URL are not allowed');
  }

  const host = normalizeHostname(parsed.hostname);
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error(`Blocked internal hostname: ${host}`);
  }

  if (options?.allowedBaseUrl && !isSameSiteHost(rawUrl, options.allowedBaseUrl)) {
    throw new Error(`URL host does not match merchant domain: ${host}`);
  }

  if (net.isIP(host) !== 0) {
    if (isBlockedIp(host)) {
      throw new Error(`Blocked private/reserved IP: ${host}`);
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (records.length === 0) {
    throw new Error(`DNS resolution returned no addresses for ${host}`);
  }
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error(`Blocked resolved private/reserved IP for ${host}`);
    }
  }

  return parsed;
}

export interface SafeFetchOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRedirects?: number;
  allowedBaseUrl?: string;
}

export async function safeFetchExternal(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const signal = AbortSignal.timeout(timeoutMs);

  let currentUrl = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    await assertSafeExternalUrl(currentUrl, {
      allowedBaseUrl: options.allowedBaseUrl,
    });

    const res = await fetch(currentUrl, {
      headers: options.headers,
      redirect: 'manual',
      signal,
    });

    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel().catch(() => {});
      const location = res.headers.get('location');
      if (!location) {
        throw new Error(`Redirect (${res.status}) missing Location header`);
      }
      if (hop === maxRedirects) {
        throw new Error(`Too many redirects (max ${maxRedirects})`);
      }
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    return res;
  }

  throw new Error('Unexpected redirect loop');
}

export async function readResponseTextWithLimit(
  res: Response,
  maxBytes = DEFAULT_MAX_BYTES
): Promise<string> {
  const contentLengthHeader = res.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      await res.body?.cancel().catch(() => {});
      throw new Error(`Response exceeds maximum allowed size (${maxBytes} bytes)`);
    }
  }

  if (!res.body) {
    return '';
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`Response exceeds maximum allowed size (${maxBytes} bytes)`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder('utf-8').decode(merged);
}

export async function readResponseJsonWithLimit<T = unknown>(
  res: Response,
  maxBytes = DEFAULT_MAX_BYTES
): Promise<T> {
  const text = await readResponseTextWithLimit(res, maxBytes);
  return JSON.parse(text) as T;
}
