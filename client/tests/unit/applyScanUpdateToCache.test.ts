import { QueryClient, QueryKey } from "@tanstack/react-query";
import { beforeEach, describe, expect, it } from "vitest";
import { resourceKeys } from "@/entities/resource/api/api";
import { GetResourcesResponse } from "@/entities/resource/api/types";
import { Resource } from "@/entities/resource/model/types";
import { applyScanUpdateToCache } from "@/entities/resource/cache/applyScanUpdateToCache";
import { ScanUpdatedEvent } from "@/entities/scan/model/scanEvents";

const SEEDED_AT = 1_000;

const createResource = (id: string): Resource => ({
  id,
  name: `resource-${id}`,
  type: "vm",
  provider: "aws",
  region: "us-east-1",
  environment: "production",
  criticality: "high",
  tags: ["team:core"],
  owner: "platform",
  openIssues: 0,
  scanStatus: null,
  lastScannedAt: null,
  scanRevision: 0,
});

const createScanUpdate = (
  resourceId: string,
  overrides: Partial<ScanUpdatedEvent> = {},
): ScanUpdatedEvent => ({
  scanId: `scan-${resourceId}`,
  resourceId,
  status: "SUCCEEDED",
  openIssues: 4,
  lastScannedAt: "2026-12-14T10:00:00.000Z",
  scanRevision: 1,
  updatedAt: "2026-12-14T10:00:00.000Z",
  ...overrides,
});

const firstPageKey = resourceKeys.get({ page: 0, pageSize: 10 });
const secondPageKey = resourceKeys.get({ page: 1, pageSize: 10 });
const filteredKey = resourceKeys.get({ page: 0, pageSize: 10, provider: "gcp" });
const byIdsKey = resourceKeys.byIds(["r-2", "r-9"]);

const getQueryState = (queryClient: QueryClient, queryKey: QueryKey) => {
  const state = queryClient.getQueryState(queryKey);
  if (state === undefined) {
    throw new Error(`Query ${JSON.stringify(queryKey)} is not cached`);
  }
  return state;
};

describe("applyScanUpdateToCache", () => {
  let queryClient: QueryClient;
  let firstPage: GetResourcesResponse;
  let secondPage: GetResourcesResponse;
  let filteredPage: GetResourcesResponse;
  let byIdsResources: Resource[];

  beforeEach(() => {
    queryClient = new QueryClient();
    firstPage = { items: [createResource("r-1"), createResource("r-2")], total: 25 };
    secondPage = { items: [createResource("r-11"), createResource("r-12")], total: 25 };
    filteredPage = { items: [createResource("r-2"), createResource("r-7")], total: 2 };
    byIdsResources = [createResource("r-2"), createResource("r-9")];

    const seed = (queryKey: QueryKey, data: unknown) =>
      queryClient.setQueryData(queryKey, data, { updatedAt: SEEDED_AT });
    seed(firstPageKey, firstPage);
    seed(secondPageKey, secondPage);
    seed(filteredKey, filteredPage);
    seed(byIdsKey, byIdsResources);
  });

  it("patches the resource in every cached query that contains it, including inactive ones", () => {
    applyScanUpdateToCache(queryClient, createScanUpdate("r-2"));

    const patchedFields = {
      scanStatus: "SUCCEEDED",
      openIssues: 4,
      lastScannedAt: "2026-12-14T10:00:00.000Z",
      scanRevision: 1,
    };
    expect(queryClient.getQueryData<GetResourcesResponse>(firstPageKey)?.items[1]).toEqual({
      ...createResource("r-2"),
      ...patchedFields,
    });
    expect(queryClient.getQueryData<GetResourcesResponse>(filteredKey)?.items[0]).toMatchObject(
      patchedFields,
    );
    expect(queryClient.getQueryData<Resource[]>(byIdsKey)?.[0]).toMatchObject(patchedFields);
  });

  it("keeps pagination metadata and the references of unchanged resources", () => {
    applyScanUpdateToCache(queryClient, createScanUpdate("r-2"));

    const updatedPage = queryClient.getQueryData<GetResourcesResponse>(firstPageKey);
    expect(updatedPage).not.toBe(firstPage);
    expect(updatedPage?.total).toBe(25);
    expect(updatedPage?.items).toHaveLength(2);
    expect(updatedPage?.items[0]).toBe(firstPage.items[0]);
    expect(updatedPage?.items[1].tags).toBe(firstPage.items[1].tags);
    expect(queryClient.getQueryData<Resource[]>(byIdsKey)?.[1]).toBe(byIdsResources[1]);
  });

  it("does not insert the resource into or write to queries that do not contain it", () => {
    const stateBefore = getQueryState(queryClient, secondPageKey);

    applyScanUpdateToCache(queryClient, createScanUpdate("r-2"));

    const stateAfter = getQueryState(queryClient, secondPageKey);
    expect(stateAfter.data).toBe(secondPage);
    expect(stateAfter.dataUpdateCount).toBe(stateBefore.dataUpdateCount);
    expect(stateAfter.dataUpdatedAt).toBe(SEEDED_AT);
  });

  it("does not write for a duplicate update with the same revision", () => {
    applyScanUpdateToCache(queryClient, createScanUpdate("r-2"));
    const pageAfterFirstUpdate = queryClient.getQueryData(firstPageKey);
    const updateCountAfterFirstUpdate = getQueryState(queryClient, firstPageKey).dataUpdateCount;

    applyScanUpdateToCache(queryClient, createScanUpdate("r-2", { scanId: "scan-repeat" }));

    expect(queryClient.getQueryData(firstPageKey)).toBe(pageAfterFirstUpdate);
    expect(getQueryState(queryClient, firstPageKey).dataUpdateCount).toBe(
      updateCountAfterFirstUpdate,
    );
  });

  it("keeps the freshness of patched queries so stale or invalidated data is still refetched", async () => {
    await queryClient.invalidateQueries({ queryKey: filteredKey, refetchType: "none" });

    applyScanUpdateToCache(queryClient, createScanUpdate("r-2"));

    expect(getQueryState(queryClient, firstPageKey).dataUpdatedAt).toBe(SEEDED_AT);
    expect(getQueryState(queryClient, filteredKey).isInvalidated).toBe(true);
    expect(getQueryState(queryClient, firstPageKey).isInvalidated).toBe(false);
  });

  it("does not mark unrelated invalidated queries as valid", async () => {
    await queryClient.invalidateQueries({ queryKey: resourceKeys.all, refetchType: "none" });

    applyScanUpdateToCache(queryClient, createScanUpdate("r-unknown"));

    for (const queryKey of [firstPageKey, secondPageKey, filteredKey, byIdsKey]) {
      expect(getQueryState(queryClient, queryKey).isInvalidated).toBe(true);
    }
  });

  it("writes only to the queries affected during a bulk scan", () => {
    const updatedQueryHashes: string[] = [];
    queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "success") {
        updatedQueryHashes.push(event.query.queryHash);
      }
    });

    for (let index = 0; index < 100; index += 1) {
      applyScanUpdateToCache(
        queryClient,
        createScanUpdate(`bulk-${index}`, { status: "PENDING" }),
      );
    }
    applyScanUpdateToCache(queryClient, createScanUpdate("r-11", { status: "PENDING" }));

    expect(updatedQueryHashes).toEqual([JSON.stringify(secondPageKey)]);
  });
});
