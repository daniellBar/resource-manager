import { QueryClient, QueryKey, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resourceKeys } from "@/entities/resource/api/api";
import { GetResourcesResponse } from "@/entities/resource/api/types";
import { Resource } from "@/entities/resource/model/types";
import { applyScanUpdateToCache } from "@/entities/resource/cache/applyScanUpdateToCache";
import { configureScanStateReconciliation } from "@/entities/resource/cache/scanStateReconciliation";
import { ScanUpdatedEvent } from "@/entities/scan/model/scanEvents";
import { ScanStatus } from "@/entities/scan/model/types";

interface ScanSnapshot {
  scanStatus: ScanStatus;
  openIssues: number;
  lastScannedAt: string | null;
  scanRevision: number;
}

const IN_PROGRESS_R1: ScanSnapshot = {
  scanStatus: "IN_PROGRESS",
  openIssues: 2,
  lastScannedAt: null,
  scanRevision: 1,
};
const SUCCEEDED_R2: ScanSnapshot = {
  scanStatus: "SUCCEEDED",
  openIssues: 5,
  lastScannedAt: "2026-12-15T10:00:00.000Z",
  scanRevision: 2,
};
const PENDING_R3: ScanSnapshot = {
  scanStatus: "PENDING",
  openIssues: 5,
  lastScannedAt: "2026-12-15T10:00:00.000Z",
  scanRevision: 3,
};

const createResource = (
  id: string,
  snapshot: ScanSnapshot,
  overrides: Partial<Resource> = {},
): Resource => ({
  id,
  name: `resource-${id}`,
  type: "vm",
  provider: "aws",
  region: "us-east-1",
  environment: "production",
  criticality: "high",
  tags: ["team:core"],
  owner: "platform",
  ...snapshot,
  ...overrides,
});

const createScanUpdate = (
  resourceId: string,
  snapshot: ScanSnapshot,
): ScanUpdatedEvent => ({
  scanId: `scan-${snapshot.scanRevision}`,
  resourceId,
  status: snapshot.scanStatus,
  openIssues: snapshot.openIssues,
  lastScannedAt: snapshot.lastScannedAt,
  scanRevision: snapshot.scanRevision,
  updatedAt: "2026-12-15T10:00:00.000Z",
});

const scanFields = (resource: Resource | undefined): ScanSnapshot | undefined =>
  resource && {
    scanStatus: resource.scanStatus as ScanStatus,
    openIssues: resource.openIssues,
    lastScannedAt: resource.lastScannedAt,
    scanRevision: resource.scanRevision,
  };

// Requests stay in flight until the test responds to them.
const createControlledFetch = <TData>() => {
  const pendingResponses: Array<(data: TData) => void> = [];
  return {
    queryFn: () =>
      new Promise<TData>((resolve) => {
        pendingResponses.push(resolve);
      }),
    respond: (data: TData) => {
      const resolve = pendingResponses.shift();
      if (resolve === undefined) {
        throw new Error("No request is in flight");
      }
      resolve(data);
    },
  };
};

const pageKey = resourceKeys.get({ page: 0, pageSize: 10 });
const filteredKey = resourceKeys.get({ page: 0, pageSize: 10, provider: "aws" });
const byIdsKey = resourceKeys.byIds(["r-1", "r-9"]);

describe("scan state reconciliation between REST responses and SSE events", () => {
  let queryClient: QueryClient;

  const fetchList = (
    queryKey: QueryKey,
    controlledFetch: ReturnType<typeof createControlledFetch<GetResourcesResponse>>,
  ) => queryClient.query({ queryKey, queryFn: controlledFetch.queryFn });

  const getList = (queryKey: QueryKey) =>
    queryClient.getQueryData<GetResourcesResponse>(queryKey);

  beforeEach(() => {
    queryClient = new QueryClient();
    configureScanStateReconciliation(queryClient);
  });

  afterEach(() => {
    queryClient.clear();
  });

  it("keeps a newer SSE update when an older REST response arrives afterwards", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const initialFetch = fetchList(pageKey, listFetch);
    listFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 11 });
    await initialFetch;

    const refetch = fetchList(pageKey, listFetch);
    applyScanUpdateToCache(queryClient, createScanUpdate("r-1", SUCCEEDED_R2));
    expect(scanFields(getList(pageKey)?.items[0])).toEqual(SUCCEEDED_R2);

    listFetch.respond({
      items: [
        createResource("r-1", IN_PROGRESS_R1, { name: "renamed", tags: ["team:new"] }),
        createResource("r-2", IN_PROGRESS_R1),
      ],
      total: 12,
    });
    await refetch;

    const committedList = getList(pageKey);
    expect(scanFields(committedList?.items[0])).toEqual(SUCCEEDED_R2);
    expect(committedList?.items[0].name).toBe("renamed");
    expect(committedList?.items[0].tags).toEqual(["team:new"]);
    expect(committedList?.items[1]).toEqual(createResource("r-2", IN_PROGRESS_R1));
    expect(committedList?.total).toBe(12);
  });

  it("applies a newer REST response that arrives after an older SSE update", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const initialFetch = fetchList(pageKey, listFetch);
    listFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 1 });
    await initialFetch;

    const refetch = fetchList(pageKey, listFetch);
    applyScanUpdateToCache(queryClient, createScanUpdate("r-1", SUCCEEDED_R2));
    listFetch.respond({ items: [createResource("r-1", PENDING_R3)], total: 1 });
    await refetch;

    expect(scanFields(getList(pageKey)?.items[0])).toEqual(PENDING_R3);
  });

  it("applies an SSE event received during the initial fetch of an uncached query", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const initialFetch = fetchList(pageKey, listFetch);

    applyScanUpdateToCache(queryClient, createScanUpdate("r-1", SUCCEEDED_R2));
    expect(getList(pageKey)).toBeUndefined();

    listFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 1 });
    await initialFetch;

    expect(scanFields(getList(pageKey)?.items[0])).toEqual(SUCCEEDED_R2);
  });

  it("keeps SSE updates received while a reconnection invalidation refetches active queries", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const observer = new QueryObserver(queryClient, {
      queryKey: pageKey,
      queryFn: listFetch.queryFn,
      staleTime: Infinity,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    listFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 1 });
    await observer.refetch({ cancelRefetch: false });

    const reconnectRefetch = queryClient.invalidateQueries({ queryKey: resourceKeys.all });
    applyScanUpdateToCache(queryClient, createScanUpdate("r-1", SUCCEEDED_R2));
    listFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 1 });
    await reconnectRefetch;

    expect(scanFields(observer.getCurrentResult().data?.items[0])).toEqual(SUCCEEDED_R2);
    expect(getQueryStateOrThrow(queryClient, pageKey).isInvalidated).toBe(false);
    unsubscribe();
  });

  it("ignores an outdated SSE event after newer state was applied, without writing", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const initialFetch = fetchList(pageKey, listFetch);
    listFetch.respond({ items: [createResource("r-1", PENDING_R3)], total: 1 });
    await initialFetch;
    const stateBefore = getQueryStateOrThrow(queryClient, pageKey);

    applyScanUpdateToCache(queryClient, createScanUpdate("r-1", SUCCEEDED_R2));

    const stateAfter = getQueryStateOrThrow(queryClient, pageKey);
    expect(stateAfter.data).toBe(stateBefore.data);
    expect(stateAfter.dataUpdateCount).toBe(stateBefore.dataUpdateCount);
  });

  it("treats an event with the same revision as a duplicate", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const initialFetch = fetchList(pageKey, listFetch);
    listFetch.respond({ items: [createResource("r-1", SUCCEEDED_R2)], total: 1 });
    await initialFetch;
    const stateBefore = getQueryStateOrThrow(queryClient, pageKey);

    applyScanUpdateToCache(queryClient, {
      ...createScanUpdate("r-1", SUCCEEDED_R2),
      openIssues: 99,
    });

    const stateAfter = getQueryStateOrThrow(queryClient, pageKey);
    expect(stateAfter.data).toBe(stateBefore.data);
    expect(stateAfter.dataUpdateCount).toBe(stateBefore.dataUpdateCount);
  });

  it("follows consecutive scans of the same resource by revision, not arrival order", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const initialFetch = fetchList(pageKey, listFetch);
    listFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 1 });
    await initialFetch;

    const secondScanInProgress: ScanSnapshot = { ...PENDING_R3, scanStatus: "IN_PROGRESS", scanRevision: 4 };
    const secondScanFailed: ScanSnapshot = { ...PENDING_R3, scanStatus: "FAILED", scanRevision: 5 };
    for (const snapshot of [SUCCEEDED_R2, PENDING_R3, secondScanFailed, secondScanInProgress]) {
      applyScanUpdateToCache(queryClient, createScanUpdate("r-1", snapshot));
    }

    expect(scanFields(getList(pageKey)?.items[0])).toEqual(secondScanFailed);
  });

  it("keeps the same resource consistent across list and by-ids queries", async () => {
    const pageFetch = createControlledFetch<GetResourcesResponse>();
    const filteredFetch = createControlledFetch<GetResourcesResponse>();
    const byIdsFetch = createControlledFetch<Resource[]>();
    const initialPageFetch = fetchList(pageKey, pageFetch);
    pageFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 1 });
    await initialPageFetch;

    const filteredInitialFetch = fetchList(filteredKey, filteredFetch);
    const byIdsInitialFetch = queryClient.query({
      queryKey: byIdsKey,
      queryFn: byIdsFetch.queryFn,
    });
    applyScanUpdateToCache(queryClient, createScanUpdate("r-1", SUCCEEDED_R2));
    filteredFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 1 });
    byIdsFetch.respond([createResource("r-1", IN_PROGRESS_R1), createResource("r-9", IN_PROGRESS_R1)]);
    await Promise.all([filteredInitialFetch, byIdsInitialFetch]);

    expect(scanFields(getList(pageKey)?.items[0])).toEqual(SUCCEEDED_R2);
    expect(scanFields(getList(filteredKey)?.items[0])).toEqual(SUCCEEDED_R2);
    const byIdsResources = queryClient.getQueryData<Resource[]>(byIdsKey);
    expect(scanFields(byIdsResources?.[0])).toEqual(SUCCEEDED_R2);
    expect(scanFields(byIdsResources?.[1])).toEqual(IN_PROGRESS_R1);
  });

  it("keeps unchanged resources referentially stable when a refetch returns equal data", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const initialFetch = fetchList(pageKey, listFetch);
    listFetch.respond({
      items: [createResource("r-1", SUCCEEDED_R2), createResource("r-2", IN_PROGRESS_R1)],
      total: 2,
    });
    await initialFetch;
    const listBefore = getList(pageKey);

    const refetch = fetchList(pageKey, listFetch);
    listFetch.respond({
      items: [createResource("r-1", SUCCEEDED_R2), createResource("r-2", IN_PROGRESS_R1)],
      total: 2,
    });
    await refetch;

    expect(getList(pageKey)).toBe(listBefore);
  });

  it("keeps the newest remembered state when events for an in-flight fetch arrive out of order", async () => {
    const listFetch = createControlledFetch<GetResourcesResponse>();
    const initialFetch = fetchList(pageKey, listFetch);

    applyScanUpdateToCache(queryClient, createScanUpdate("r-1", PENDING_R3));
    applyScanUpdateToCache(queryClient, createScanUpdate("r-1", SUCCEEDED_R2));
    listFetch.respond({ items: [createResource("r-1", IN_PROGRESS_R1)], total: 1 });
    await initialFetch;

    expect(scanFields(getList(pageKey)?.items[0])).toEqual(PENDING_R3);
  });
});

const getQueryStateOrThrow = (queryClient: QueryClient, queryKey: QueryKey) => {
  const state = queryClient.getQueryState(queryKey);
  if (state === undefined) {
    throw new Error(`Query ${JSON.stringify(queryKey)} is not cached`);
  }
  return state;
};
