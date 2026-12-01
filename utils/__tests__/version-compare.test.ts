import { describe, it, expect, afterEach, vi } from "vitest";
import { isUpdateAvailable, fetchLatestRelease } from "../version-compare";

afterEach(() => {
  delete process.env.NEXT_PUBLIC_UPDATE_CHECK_REPO;
  vi.unstubAllGlobals();
});

describe("isUpdateAvailable", () => {
  it("detects a newer major, minor and patch", () => {
    expect(isUpdateAvailable("1.1.9", "1.2.0")).toBe(true);
    expect(isUpdateAvailable("1.1.9", "1.1.10")).toBe(true);
    expect(isUpdateAvailable("1.1.9", "2.0.0")).toBe(true);
  });

  it("treats equal and older versions as up to date", () => {
    expect(isUpdateAvailable("1.1.9", "1.1.9")).toBe(false);
    expect(isUpdateAvailable("1.2.0", "1.1.9")).toBe(false);
  });

  it("ignores a leading v and pads short versions", () => {
    expect(isUpdateAvailable("1.1.9", "v1.1.10")).toBe(true);
    expect(isUpdateAvailable("1.1", "1.1.0")).toBe(false);
    expect(isUpdateAvailable("1", "1.0.1")).toBe(true);
  });
});

describe("fetchLatestRelease", () => {
  it("does not touch the network when no repository is configured", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    await expect(fetchLatestRelease()).resolves.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns the tag and html url of the configured repository", async () => {
    process.env.NEXT_PUBLIC_UPDATE_CHECK_REPO = "owner/repo";
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ tag_name: "1.2.3", html_url: "https://example.test/1.2.3" }),
    });
    vi.stubGlobal("fetch", fetchSpy);

    await expect(fetchLatestRelease()).resolves.toEqual({
      version: "1.2.3",
      url: "https://example.test/1.2.3",
    });
    expect(fetchSpy.mock.calls[0][0]).toBe("https://api.github.com/repos/owner/repo/releases/latest");
  });

  it("resolves null when the release endpoint answers with an error", async () => {
    process.env.NEXT_PUBLIC_UPDATE_CHECK_REPO = "owner/repo";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));

    await expect(fetchLatestRelease()).resolves.toBeNull();
  });
});
