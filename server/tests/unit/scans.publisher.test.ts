import { describe, expect, it, vi } from "vitest";
import { onScanUpdated, publishScanUpdated } from "../../src/modules/scans/scans.events";
import { withScanUpdatePublishing } from "../../src/modules/scans/scans.publisher";
import type { ClaimedScanUpdate, ScanUpdate } from "../../src/modules/scans/scans.types";

const update = (overrides: Partial<ScanUpdate> = {}): ScanUpdate => ({
  scanId: "scan-1",
  resourceId: "resource-1",
  status: "IN_PROGRESS",
  openIssues: 3,
  lastScannedAt: null,
  scanRevision: 1,
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

const claimed = (id: string, resourceId: string): ClaimedScanUpdate => ({
  id,
  resourceId,
  update: update({ scanId: id, resourceId }),
});

const createHarness = () => {
  const persistence = {
    claimPendingScans: vi.fn(),
    markScanSucceeded: vi.fn(),
    markScanFailed: vi.fn(),
  };
  const publish = vi.fn<(update: ScanUpdate) => void>();
  return { persistence, publish, store: withScanUpdatePublishing(persistence, publish) };
};

describe("withScanUpdatePublishing", () => {
  it("publishes an IN_PROGRESS update for every claimed scan and returns plain claims", async () => {
    const h = createHarness();
    h.persistence.claimPendingScans.mockResolvedValue([
      claimed("scan-1", "resource-1"),
      claimed("scan-2", "resource-2"),
    ]);

    const result = await h.store.claimPendingScans(5);

    expect(h.persistence.claimPendingScans).toHaveBeenCalledWith(5);
    expect(result).toEqual([
      { id: "scan-1", resourceId: "resource-1" },
      { id: "scan-2", resourceId: "resource-2" },
    ]);
    expect(h.publish).toHaveBeenCalledTimes(2);
    expect(h.publish).toHaveBeenNthCalledWith(1, claimed("scan-1", "resource-1").update);
    expect(h.publish).toHaveBeenNthCalledWith(2, claimed("scan-2", "resource-2").update);
  });

  it("publishes nothing when nothing was claimed or the claim fails", async () => {
    const h = createHarness();
    h.persistence.claimPendingScans.mockResolvedValueOnce([]);
    h.persistence.claimPendingScans.mockRejectedValueOnce(new Error("db down"));

    await h.store.claimPendingScans(5);
    await expect(h.store.claimPendingScans(5)).rejects.toThrow("db down");

    expect(h.publish).not.toHaveBeenCalled();
  });

  it("publishes the persisted SUCCEEDED update only after the write resolves", async () => {
    const h = createHarness();
    let resolveWrite: (value: ScanUpdate) => void = () => undefined;
    h.persistence.markScanSucceeded.mockReturnValue(
      new Promise<ScanUpdate>((resolve) => {
        resolveWrite = resolve;
      })
    );

    const pending = h.store.markScanSucceeded("scan-1", "resource-1", 7);
    await Promise.resolve();
    expect(h.publish).not.toHaveBeenCalled();

    const persisted = update({ status: "SUCCEEDED", openIssues: 7, lastScannedAt: "x" });
    resolveWrite(persisted);
    await pending;

    expect(h.persistence.markScanSucceeded).toHaveBeenCalledWith("scan-1", "resource-1", 7);
    expect(h.publish).toHaveBeenCalledExactlyOnceWith(persisted);
  });

  it("publishes the FAILED update with the preserved resource values", async () => {
    const h = createHarness();
    const persisted = update({
      status: "FAILED",
      openIssues: 12,
      lastScannedAt: "2025-12-01T00:00:00.000Z",
    });
    h.persistence.markScanFailed.mockResolvedValue(persisted);

    await h.store.markScanFailed("scan-1", "Simulated scan failure");

    expect(h.persistence.markScanFailed).toHaveBeenCalledWith("scan-1", "Simulated scan failure");
    expect(h.publish).toHaveBeenCalledExactlyOnceWith(persisted);
  });

  it("does not publish and propagates the error when persistence fails", async () => {
    const h = createHarness();
    h.persistence.markScanSucceeded.mockRejectedValue(new Error("rolled back"));
    h.persistence.markScanFailed.mockRejectedValue(new Error("invalid transition"));

    await expect(h.store.markScanSucceeded("scan-1", "resource-1", 1)).rejects.toThrow(
      "rolled back"
    );
    await expect(h.store.markScanFailed("scan-1", "reason")).rejects.toThrow("invalid transition");

    expect(h.publish).not.toHaveBeenCalled();
  });
});

describe("scan update events", () => {
  it("delivers updates to every listener and survives a failing listener", () => {
    const failing = vi.fn(() => {
      throw new Error("listener failure");
    });
    const healthy = vi.fn();
    const unsubscribeFailing = onScanUpdated(failing);
    const unsubscribeHealthy = onScanUpdated(healthy);

    expect(() => {
      publishScanUpdated(update());
    }).not.toThrow();
    unsubscribeFailing();
    unsubscribeHealthy();
    publishScanUpdated(update());

    expect(failing).toHaveBeenCalledTimes(1);
    expect(healthy).toHaveBeenCalledTimes(1);
    expect(healthy).toHaveBeenCalledWith(update());
  });
});
