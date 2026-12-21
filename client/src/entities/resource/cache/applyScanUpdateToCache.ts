import { QueryClient, QueryKey } from "@tanstack/react-query";
import { ScanUpdatedEvent } from "@/entities/scan/model/scanEvents";
import { resourceKeys } from "../api/api";
import { GetResourcesResponse } from "../api/types";
import { applyNewerScanState } from "../model/scanRevision";
import { Resource, ResourceScanState } from "../model/types";
import { trackLatestScanState } from "./scanStateReconciliation";

const toResourceScanState = (
  scanUpdate: ScanUpdatedEvent,
): ResourceScanState => ({
  scanStatus: scanUpdate.status,
  openIssues: scanUpdate.openIssues,
  lastScannedAt: scanUpdate.lastScannedAt,
  scanRevision: scanUpdate.scanRevision,
});

export const patchResourcesWithScanUpdate = (
  resources: Resource[],
  scanUpdate: ScanUpdatedEvent,
): Resource[] => {
  const resourceIndex = resources.findIndex(
    (resource) => resource.id === scanUpdate.resourceId,
  );
  if (resourceIndex === -1) {
    return resources;
  }
  const currentResource = resources[resourceIndex];
  const updatedResource = applyNewerScanState(
    currentResource,
    toResourceScanState(scanUpdate),
  );
  if (updatedResource === currentResource) {
    return resources;
  }
  return resources.map((resource, position) =>
    position === resourceIndex ? updatedResource : resource,
  );
};

// setQueryData marks a query fresh and valid even when its data is unchanged,
// so only changed queries are written and their staleness is carried over.
const updateChangedQueries = <TData>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  updateData: (cachedData: TData) => TData,
) => {
  queryClient
    .getQueryCache()
    .findAll({ queryKey })
    .forEach((query) => {
      const cachedData = query.state.data as TData | undefined;
      if (cachedData === undefined) {
        return;
      }
      const updatedData = updateData(cachedData);
      if (updatedData === cachedData) {
        return;
      }
      const { dataUpdatedAt, isInvalidated } = query.state;
      queryClient.setQueryData(query.queryKey, updatedData, {
        updatedAt: dataUpdatedAt,
      });
      if (isInvalidated) {
        query.invalidate();
      }
    });
};

export const applyScanUpdateToCache = (
  queryClient: QueryClient,
  scanUpdate: ScanUpdatedEvent,
) => {
  trackLatestScanState(
    queryClient,
    scanUpdate.resourceId,
    toResourceScanState(scanUpdate),
  );
  updateChangedQueries<GetResourcesResponse>(
    queryClient,
    resourceKeys.lists(),
    (cachedList) => {
      const updatedItems = patchResourcesWithScanUpdate(
        cachedList.items,
        scanUpdate,
      );
      return updatedItems === cachedList.items
        ? cachedList
        : { ...cachedList, items: updatedItems };
    },
  );
  updateChangedQueries<Resource[]>(
    queryClient,
    resourceKeys.allByIds(),
    (cachedResources) =>
      patchResourcesWithScanUpdate(cachedResources, scanUpdate),
  );
};
