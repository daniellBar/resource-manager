import { useMemo } from "react";

const EMPTY_IDS: string[] = [];

interface UseRowSelectionParams<T> {
  data: T[];
  getRowId?: (row: T) => string;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
}

export const useRowSelection = <T>({
  data,
  getRowId,
  selectedIds,
  onSelectionChange,
}: UseRowSelectionParams<T>) => {
  const selectedIdSet = useMemo(
    () => new Set(selectedIds ?? EMPTY_IDS),
    [selectedIds],
  );

  const pageRowIds = useMemo(
    () => (getRowId ? data.map(getRowId) : EMPTY_IDS),
    [data, getRowId],
  );

  const selectedPageRowCount = pageRowIds.filter((rowId) =>
    selectedIdSet.has(rowId),
  ).length;

  const isAllPageRowsSelected =
    pageRowIds.length > 0 && selectedPageRowCount === pageRowIds.length;

  const isSomePageRowsSelected =
    selectedPageRowCount > 0 && !isAllPageRowsSelected;

  const handleToggleAllPageRows = (checked: boolean) => {
    if (!onSelectionChange) {
      return;
    }

    if (checked) {
      const nextSelectedIds = new Set(selectedIds ?? EMPTY_IDS);

      pageRowIds.forEach((rowId) => {
        nextSelectedIds.add(rowId);
      });

      onSelectionChange(Array.from(nextSelectedIds));
      return;
    }

    const pageRowIdSet = new Set(pageRowIds);

    onSelectionChange(
      (selectedIds ?? EMPTY_IDS).filter((rowId) => !pageRowIdSet.has(rowId)),
    );
  };

  const handleToggleRow = (rowId: string, checked: boolean) => {
    if (!onSelectionChange) {
      return;
    }

    const currentSelectedIds = selectedIds ?? EMPTY_IDS;

    if (checked) {
      if (selectedIdSet.has(rowId)) {
        return;
      }

      onSelectionChange([...currentSelectedIds, rowId]);
      return;
    }

    onSelectionChange(
      currentSelectedIds.filter((selectedId) => selectedId !== rowId),
    );
  };

  return {
    selectedIdSet,
    pageRowIds,
    isAllPageRowsSelected,
    isSomePageRowsSelected,
    handleToggleAllPageRows,
    handleToggleRow,
  };
};
