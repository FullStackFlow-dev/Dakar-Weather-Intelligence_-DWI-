const configuredUrl = (
  process.env.DWI_API_URL ?? process.env.NEXT_PUBLIC_DWI_API_URL ?? ""
).trim().replace(/\/$/, "");

export const EXTERNAL_DWI_API_URL: string | null = configuredUrl || null;
export const DWI_API_URL = EXTERNAL_DWI_API_URL ?? "http://127.0.0.1:8000";

/** Au-delà de 2 h sans nouvelle collecte, la source externe est considérée périmée. */
export const EXTERNAL_MAX_STALE_MS = 2 * 60 * 60 * 1000;

export function isTimestampStale(
  iso: string | null | undefined,
  maxAgeMs = EXTERNAL_MAX_STALE_MS,
): boolean {
  if (!iso || typeof iso !== "string") return true;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return true;
  return Date.now() - ms > maxAgeMs;
}

interface ExternalStatusCache {
  checkedAt: number;
  lastCollectedAt: string | null;
  stale: boolean;
}

const EXTERNAL_STATUS_CACHE_TTL_MS = 60 * 1000;
const globalForExternalStatus = globalThis as typeof globalThis & {
  __dwiExternalStatusCache?: ExternalStatusCache;
};

export async function probeExternalApiStatus(): Promise<{
  lastCollectedAt: string | null;
  stale: boolean;
  reachable: boolean;
}> {
  if (!EXTERNAL_DWI_API_URL) {
    return { lastCollectedAt: null, stale: true, reachable: false };
  }
  const cached = globalForExternalStatus.__dwiExternalStatusCache;
  if (cached && Date.now() - cached.checkedAt < EXTERNAL_STATUS_CACHE_TTL_MS) {
    return { lastCollectedAt: cached.lastCollectedAt, stale: cached.stale, reachable: true };
  }
  try {
    const res = await fetch(`${EXTERNAL_DWI_API_URL}/system/status`, {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      globalForExternalStatus.__dwiExternalStatusCache = {
        checkedAt: Date.now(),
        lastCollectedAt: null,
        stale: true,
      };
      return { lastCollectedAt: null, stale: true, reachable: false };
    }
    const body = (await res.json()) as { lastCollectedAt?: string | null; database?: string };
    const lastCollectedAt = typeof body.lastCollectedAt === "string" ? body.lastCollectedAt : null;
    const stale = body.database === "degraded" || isTimestampStale(lastCollectedAt);
    globalForExternalStatus.__dwiExternalStatusCache = {
      checkedAt: Date.now(),
      lastCollectedAt,
      stale,
    };
    return { lastCollectedAt, stale, reachable: true };
  } catch {
    globalForExternalStatus.__dwiExternalStatusCache = {
      checkedAt: Date.now(),
      lastCollectedAt: null,
      stale: true,
    };
    return { lastCollectedAt: null, stale: true, reachable: false };
  }
}

