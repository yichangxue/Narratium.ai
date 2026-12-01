/**
 * Remote content sources.
 *
 * The upstream Narratium project is archived and the companion repositories it
 * used to serve content from (`Narratium/Character-Card`, `Narratium/Preset`)
 * no longer exist. A build with no configuration therefore has to stay fully
 * usable: every source below is opt-in, and callers that find no source fall
 * back to local import instead of waiting on an endpoint that will never
 * answer.
 *
 * Configure through NEXT_PUBLIC_* variables — see .env.example.
 */

export const REMOTE_FETCH_TIMEOUT_MS = 8000;

export interface RemoteSource {
  /** Directory-listing endpoint returning `[{ name, download_url, sha }]`. */
  apiUrl: string;
  /** Base URL used to build a download URL for a single file. */
  rawBaseUrl: string;
}

function makeSource(
  apiUrl: string | undefined,
  rawBaseUrl: string | undefined,
): RemoteSource | null {
  if (!apiUrl || !rawBaseUrl) return null;
  return { apiUrl, rawBaseUrl };
}

/** Character card source. Disabled unless both env vars are set. */
export function getCharacterCardSource(): RemoteSource | null {
  return makeSource(
    process.env.NEXT_PUBLIC_CHARACTER_CARD_API_URL,
    process.env.NEXT_PUBLIC_CHARACTER_CARD_RAW_BASE_URL,
  );
}

/**
 * Repository ("owner/name") whose GitHub releases drive the update check.
 * `null` disables the check, which is the correct default now that the
 * upstream project is archived.
 */
export function getUpdateCheckRepo(): string | null {
  return process.env.NEXT_PUBLIC_UPDATE_CHECK_REPO || null;
}

/**
 * `fetch` with a hard timeout. The dead character-card endpoint used to spin
 * forever because nothing bounded the request.
 */
export async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
  timeoutMs: number = REMOTE_FETCH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch JSON, resolving `null` on network, timeout or HTTP errors. */
export async function fetchJsonOrNull<T>(
  url: string,
  timeoutMs?: number,
): Promise<T | null> {
  try {
    const response = await fetchWithTimeout(url, undefined, timeoutMs);
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch (error) {
    console.warn(`[remote-sources] request failed: ${url}`, error);
    return null;
  }
}
