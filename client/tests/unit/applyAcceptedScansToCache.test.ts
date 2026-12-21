import { QueryClient, QueryKey } from "@tanstack/react-query";
import { beforeEach, describe, expect, it } from "vitest";
import { resourceKeys } from "@/entities/resource/api/api";
import { GetResourcesResponse } from "@/entities/resource/api/types";
import { configureScanStateReconciliation } from "@/entities/resource/cache/scanStateReconciliation";
import { Resource } from "@/entities/resource/model/types";
import { applyAcceptedScansToCache } from "@/entities/scan/cache/applyAcceptedScansToCache";
import { AcceptedScan, InitiateScansResponse } from "@/entities/scan/api/types";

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

const createAcceptedScan = (
  resourceId: string,
  overrides: Partial<AcceptedScan> = {},
): AcceptedScan => ({
  resourceId,
  scanId: `scan-${resourceId}`,
  status: "PENDING",
  openIssues: 4,
  lastScannedAt: "2026-12-14T10:00:00.000Z",
  scanRevision: 1,
  updatedAt: "2026-12-14T10:00:00.000Z",
  ...overrides,
});

const toResponse = (
  accepted: AcceptedScan[],
  skipped: InitiateScansResponse["skipped"] = [],
): InitiateScansResponse => ({ accepted, skipped });

const firstPageKey = resourceKeys.get({ page: 0, pageSize: 10 });
const byIdsKey = resourceKeys.byIds(["r-2", "r-9"]);

const getQueryState = (queryClient: QueryClient, queryKey: QueryKey) => {
  const state = queryClient.getQueryState(queryKey);
  if (state === undefined) {
    throw new Error(`Query ${JSON.stringify(queryKey)} is not cached`);
  }
  return state;
};

describe("applyAcceptedScansToCache", () => {
  let queryClient: QueryClient;
  let firstPage: GetResourcesResponse;
  let byIdsResources: Resource[];

  beforeEach(() => {
    queryClient = new QueryClient();
    firstPage = { items: [createResource("r-1"), createResource("r-2")], total: 2 };
    byIdsResources = [createResource("r-2"), createResource("r-9")];

    const seed = (queryKey: QueryKey, data: unknown) =>
      queryClient.setQueryData(queryKey, data);
    seed(firstPageKey, firstPage);
    seed(byIdsKey, byIdsResources);
  });

  it("patches every accepted scan into every cached query that contains it", () => {
    applyAcceptedScansToCache(
      queryClient,
      toResponse([createAcceptedScan("r-1"), createAcceptedScan("r-2")]),
    );

    const patched = queryClient.getQueryData<GetResourcesResponse>(firstPageKey);
    expect(patched?.items[0]).toMatchObject({ scanStatus: "PENDING", scanRevision: 1 });
    expect(patched?.items[1]).toMatchObject({ scanStatus: "PENDING", scanRevision: 1 });
    expect(queryClient.getQueryData<Resource[]>(byIdsKey)?.[0]).toMatchObject({
      scanStatus: "PENDING",
      scanRevision: 1,
    });
  });

  it("only applies entries in accepted, leaving everything else untouched", () => {
    const stateBefore = getQueryState(queryClient, byIdsKey);

    applyAcceptedScansToCache(
      queryClient,
      toResponse([createAcceptedScan("r-1")], [{ resourceId: "r-2", reason: "SCAN_ALREADY_ACTIVE" }]),
    );

    expect(queryClient.getQueryData<Resource[]>(byIdsKey)).toBe(stateBefore.data);
  });

  it("does not write to queries that do not contain the accepted resource", () => {
    const stateBefore = getQueryState(queryClient, byIdsKey);

    applyAcceptedScansToCache(queryClient, toResponse([createAcceptedScan("r-1")]));

    const stateAfter = getQueryState(queryClient, byIdsKey);
    expect(stateAfter.data).toBe(stateBefore.data);
    expect(stateAfter.dataUpdateCount).toBe(stateBefore.dataUpdateCount);
  });

  it("keeps an accepted scan's state when a REST response already in flight arrives afterwards", async () => {
    configureScanStateReconciliation(queryClient);

    let resolveFetch: ((data: GetResourcesResponse) => void) | undefined;
    const refetch = queryClient.query({
      queryKey: firstPageKey,
      queryFn: () =>
        new Promise<GetResourcesResponse>((resolve) => {
          resolveFetch = resolve;
        }),
    });

    applyAcceptedScansToCache(queryClient, toResponse([createAcceptedScan("r-1")]));

    resolveFetch?.({
      items: [createResource("r-1"), createResource("r-2")],
      total: 2,
    });
    await refetch;

    const committed = queryClient.getQueryData<GetResourcesResponse>(firstPageKey);
    expect(committed?.items[0]).toMatchObject({ scanStatus: "PENDING", scanRevision: 1 });
  });
});
