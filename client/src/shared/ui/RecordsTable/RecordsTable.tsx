import clsx from "clsx";
import { useLocalStorage } from "react-use";
import { TableView } from "./components/TableView";
import { ColumnState, RecordTableProps } from "./RecordsTable.types";

export const RecordsTable = <T,>(props: RecordTableProps<T>) => {
  const {
    tableId,
    columns,
    data,
    page,
    pageSize,
    total,
    onPageChange,
    isLoading,
    isFetching,
    selectable,
    onRowClick,
    toolbar,
    fillHeight = false,
  } = props;

  const [storedState, setStoredState] = useLocalStorage<{
    [id: string]: ColumnState;
  }>("table", {});

  const columnState = storedState?.[tableId] ?? {};

  const handleColumnChange = (newState: ColumnState) => {
    setStoredState({
      ...storedState,
      [tableId]: newState,
    });
  };

  return (
    <div className={clsx("flex flex-col", fillHeight && "min-h-0")}>
      <TableView
        data={data}
        toolbar={toolbar}
        columns={columns}
        onColumnChange={handleColumnChange}
        columnState={columnState}
        onRowClick={onRowClick}
        isLoading={isLoading}
        isFetching={isFetching}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={onPageChange}
        fillHeight={fillHeight}
        selectable={selectable}
        selectedIds={selectable ? props.selectedIds : undefined}
        getRowId={selectable ? props.getRowId : undefined}
        onSelectionChange={selectable ? props.onSelectionChange : undefined}
      />
    </div>
  );
};
