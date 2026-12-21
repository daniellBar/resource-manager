import { useState } from "react";
import { Resource } from "@/entities/resource/model/types";
import { getErrorMessage } from "@/shared/utils/getErrorMessage";
import { RecordsTable } from "@/shared/ui/RecordsTable/RecordsTable";
import { Retry } from "@/shared/ui/Retry/Retry";
import { RESOURCE_TEXTS } from "../../texts";
import { FilterBar } from "./components/FilterBar";
import { SelectionToolbar } from "./components/SelectionToolbar";
import { resourceColumns } from "./resourceColumns";
import { useResources } from "./useResources";
import { useStartScan } from "./useStartScan";

const getResourceId = (resource: Resource) => resource.id;

export const ResourcesPage = () => {
  const {
    resources,
    total,
    page,
    pageSize,
    filters,
    loadingStates,
    handlers,
    refetch,
  } = useResources();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const scan = useStartScan({
    selectedIds,
    pageResources: resources,
    isPageLoading: loadingStates.isLoading,
    isPageFetching: loadingStates.isFetching,
  });

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-5">
      <div>
        <h1 className="text-2xl font-medium text-ui-text">
          {RESOURCE_TEXTS.PAGE_TITLE}
        </h1>
        <p className="mt-1 text-sm text-ui-muted">
          {RESOURCE_TEXTS.PAGE_DESCRIPTION}
        </p>
      </div>

      <FilterBar
        search={filters.search}
        provider={filters.provider}
        environment={filters.environment}
        criticality={filters.criticality}
        onSearchChange={handlers.handleSearchChange}
        onProviderChange={handlers.handleProviderChange}
        onEnvironmentChange={handlers.handleEnvironmentChange}
        onCriticalityChange={handlers.handleCriticalityChange}
        onClearFilters={handlers.handleClearFilters}
      />

      {loadingStates.isError ? (
        <Retry
          message={getErrorMessage(
            loadingStates.error,
            RESOURCE_TEXTS.ERROR_LOADING_RESOURCES,
          )}
          onRetry={() => {
            refetch();
          }}
        />
      ) : (
        <RecordsTable
          tableId="resources"
          columns={resourceColumns}
          data={resources}
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={handlers.handlePageChange}
          isLoading={loadingStates.isLoading}
          isFetching={loadingStates.isFetching}
          fillHeight
          selectable
          selectedIds={selectedIds}
          getRowId={getResourceId}
          onSelectionChange={setSelectedIds}
          toolbar={
            <SelectionToolbar
              selectedCount={selectedIds.length}
              scannableCount={scan.scannableCount}
              canStartScan={scan.canStart}
              isStartingScan={scan.isStarting}
              onStartScan={scan.startScan}
              onClear={() => setSelectedIds([])}
            />
          }
        />
      )}
    </section>
  );
};
