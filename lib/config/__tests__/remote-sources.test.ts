import { describe, it, expect, afterEach, vi } from "vitest";
import {
  fetchJsonOrNull,
  fetchWithTimeout,
  getCharacterCardSource,
  getUpdateCheckRepo,
} from "../remote-sources";

const ENV_KEYS = [
  "NEXT_PUBLIC_CHARACTER_CARD_API_URL",
  "NEXT_PUBLIC_CHARACTER_CARD_RAW_BASE_URL",
  "NEXT_PUBLIC_UPDATE_CHECK_REPO",
];

function clearEnv() {
  for (const key of ENV_KEYS) delete process.env[key];
}

afterEach(() => {
  clearEnv();
  vi.unstubAllGlobals();
});

describe("remote content sources", () => {
  it("keeps the character card source disabled until both URLs are configured", () => {
    clearEnv();
    expect(getCharacterCardSource()).toBeNull();

    process.env.NEXT_PUBLIC_CHARACTER_CARD_API_URL = "https://example.test/cards";
    expect(getCharacterCardSource()).toBeNull();

    process.env.NEXT_PUBLIC_CHARACTER_CARD_RAW_BASE_URL = "https://example.test/raw/";
    expect(getCharacterCardSource()).toEqual({
      apiUrl: "https://example.test/cards",
      rawBaseUrl: "https://example.test/raw/",
    });
  });

  it("disables the update check unless a repository is configured", () => {
    clearEnv();
    expect(getUpdateCheckRepo()).toBeNull();

    process.env.NEXT_PUBLIC_UPDATE_CHECK_REPO = "owner/repo";
    expect(getUpdateCheckRepo()).toBe("owner/repo");
  });

  it("resolves null instead of throwing when the endpoint answers with an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) }),
    );

    await expect(fetchJsonOrNull("https://example.test/gone")).resolves.toBeNull();
  });

  it("resolves null instead of throwing when the request itself fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network down")));

    await expect(fetchJsonOrNull("https://example.test/unreachable")).resolves.toBeNull();
  });

  it("aborts a request that exceeds the timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      })),
    );

    const startedAt = Date.now();
    await expect(
      fetchWithTimeout("https://example.test/slow", undefined, 30),
    ).rejects.toThrow();
    expect(Date.now() - startedAt).toBeLessThan(1000);
  });
});
