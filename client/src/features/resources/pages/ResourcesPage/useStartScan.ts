import { useMemo } from "react";
import { Resource } from "@/entities/resource/model/types";
import { useGetResourcesByIds } from "@/entities/resource/queries/useGetResourcesByIds";
import { getScannableResourceIds } from "@/entities/scan/model/scanStatus";
import { useInitiateScans } from "@/entities/scan/queries/useInitiateScans";
import { useToast } from "@/shared/ui/Toast/Toast";
import {
  getScanFailureNotification,
  getScanInitiationNotification,
} from "./scanNotifications";

interface UseStartScanParams {
  selectedIds: string[];
  pageResources: Resource[];
  isPageLoading: boolean;
  isPageFetching: boolean;
}

export const useStartScan = ({
  selectedIds,
  pageResources,
  isPageLoading,
  isPageFetching,
}: UseStartScanParams) => {
  const { notify } = useToast();
  const { mutate, isPending } = useInitiateScans();

  const pageResourcesById = useMemo(
    () => new Map(pageResources.map((resource) => [resource.id, resource])),
    [pageResources],
  );

  const offPageIds = useMemo(
    () =>
      isPageLoading
        ? []
        : selectedIds.filter((id) => !pageResourcesById.has(id)),
    [isPageLoading, selectedIds, pageResourcesById],
  );

  const { data: offPageResources, isFetching: isOffPageFetching } =
    useGetResourcesByIds(offPageIds);

  const scannableIds = useMemo(() => {
    const offPageResourcesById = new Map(
      (offPageResources ?? []).map((resource) => [resource.id, resource]),
    );

    const selectedResources = selectedIds
      .map((id) => pageResourcesById.get(id) ?? offPageResourcesById.get(id))
      .filter((resource) => resource !== undefined);

    return getScannableResourceIds(selectedResources);
  }, [selectedIds, pageResourcesById, offPageResources]);

  const isResolvingSelection = isPageFetching || isOffPageFetching;

  const startScan = () => {
    if (isPending || isResolvingSelection || scannableIds.length === 0) {
      return;
    }

    mutate(
      { resourceIds: scannableIds },
      {
        onSuccess: (response) => {
          notify(getScanInitiationNotification(response));
        },
        onError: (error) => {
          notify(getScanFailureNotification(error));
        },
      },
    );
  };

  return {
    scannableCount: scannableIds.length,
    isStarting: isPending,
    canStart: !isResolvingSelection && scannableIds.length > 0,
    startScan,
  };
};
