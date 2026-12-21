import { QueryClient, replaceEqualDeep } from "@tanstack/react-query";
import { resourceKeys } from "../api/api";
import { GetResourcesResponse } from "../api/types";
import { applyNewerScanState, isNewerScanState } from "../model/scanRevision";
import { Resource, ResourceScanState } from "../model/types";

type LatestScanStates = Map<string, ResourceScanState>;

const latestScanStatesByClient = new WeakMap<QueryClient, LatestScanStates>();

const getLatestScanStates = (queryClient: QueryClient): LatestScanStates => {
  let latestScanStates = latestScanStatesByClient.get(queryClient);
  if (latestScanStates === undefined) {
    latestScanStates = new Map();
    latestScanStatesByClient.set(queryClient, latestScanStates);
  }
  return latestScanStates;
};

export const trackLatestScanState = (
  queryClient: QueryClient,
  resourceId: string,
  scanState: ResourceScanState,
) => {
  const latestScanStates = getLatestScanStates(queryClient);
  const knownScanState = latestScanStates.get(resourceId);
  if (
    knownScanState === undefined ||
    isNewerScanState(scanState, knownScanState)
  ) {
    latestScanStates.set(resourceId, scanState);
  }
};

const reconcileResources = (
  resources: Resource[],
  latestScanStates: LatestScanStates,
): Resource[] =>
  resources.map((resource) => {
    const latestScanState = latestScanStates.get(resource.id);
    return latestScanState === undefined
      ? resource
      : applyNewerScanState(resource, latestScanState);
  });

// structuralSharing runs whenever data is committed to these queries, so
// responses that were in flight cannot overwrite newer scan state.
export const configureScanStateReconciliation = (queryClient: QueryClient) => {
  const latestScanStates = getLatestScanStates(queryClient);

  queryClient.setQueryDefaults(resourceKeys.lists(), {
    structuralSharing: (cachedData, incomingData) => {
      const incomingList = incomingData as GetResourcesResponse;
      return replaceEqualDeep(cachedData, {
        ...incomingList,
        items: reconcileResources(incomingList.items, latestScanStates),
      });
    },
  });
  queryClient.setQueryDefaults(resourceKeys.allByIds(), {
    structuralSharing: (cachedData, incomingData) =>
      replaceEqualDeep(
        cachedData,
        reconcileResources(incomingData as Resource[], latestScanStates),
      ),
  });
};
