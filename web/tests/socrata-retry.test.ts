import { afterEach, describe, expect, it, vi } from "vitest";

// The client is a server module; these stand-ins let it load under Vitest.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: <T>(fn: T) => fn }));

const { fetchDataset } = await import("@/lib/austin/client.server");
const { CURRENT_INTAKES } = await import("@/lib/austin/datasets");

function okResponse(json: () => Promise<unknown>): Response {
  return { ok: true, status: 200, json } as unknown as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * The production build prerendered pages with no data because Austin dropped
 * a connection while the multi-megabyte body was still arriving. `fetch`
 * itself had succeeded, so the old retry loop never saw the failure: the
 * error surfaced from `response.json()` ("TypeError: terminated") and failed
 * the whole snapshot. A cut-off body is now retried like any network failure.
 */
describe("Socrata retries", () => {
  it("retries a response whose body is cut off mid-download", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okResponse(() => Promise.reject(new TypeError("terminated"))))
      .mockResolvedValueOnce(okResponse(() => Promise.resolve([{ id: "1" }, { id: "2" }])));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchDataset(CURRENT_INTAKES, ["id"]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.rows).toHaveLength(2);
  });

  it("still gives up after the last attempt", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(okResponse(() => Promise.reject(new TypeError("terminated")))),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchDataset(CURRENT_INTAKES, ["id", "timestamp"])).rejects.toThrow(/cut off/);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  }, 20_000);
});
