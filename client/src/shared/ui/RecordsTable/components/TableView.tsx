import clsx from "clsx";
import { useMeasure } from "react-use";

import { Checkbox } from "../../Checkbox/Checkbox";
import { ColumnDefinition, ColumnState } from "../RecordsTable.types";
import { MIN_COLUMN_WIDTH, useColumnResize } from "../useColumnResize";
import { useRowSelection } from "../useRowSelection";
import { DefaultEmptyView } from "./DefaultEmptyView";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./TableElements";
import { TablePagination } from "./TablePagination";
import { TableSkeleton } from "./TableSkeleton";

const CHECKBOX_COLUMN_WIDTH = 48;

interface TableViewProps<T> {
  data: T[];
  columns: ColumnDefinition<T>[];
  onRowClick?: (row: T, e: React.MouseEvent) => void;
  className?: string;
  isLoading?: boolean;
  isFetching?: boolean;
  onColumnChange: (newColumnState: ColumnState) => void;
  columnState?: ColumnState;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  selectable?: boolean;
  selectedIds?: string[];
  getRowId?: (row: T) => string;
  onSelectionChange?: (ids: string[]) => void;
  fillHeight?: boolean;
  toolbar?: React.ReactNode;
}

export const TableView = <T,>({
  columns,
  data,
  toolbar,
  onRowClick,
  className,
  onColumnChange,
  columnState = {},
  isLoading,
  isFetching = false,
  page,
  pageSize,
  total,
  onPageChange,
  selectable = false,
  selectedIds,
  getRowId,
  onSelectionChange,
  fillHeight = false,
}: TableViewProps<T>) => {
  const [containerRef, { width: containerWidth }] =
    useMeasure<HTMLDivElement>();

  const { startResize } = useColumnResize(columnState, onColumnChange);

  const {
    selectedIdSet,
    pageRowIds,
    isAllPageRowsSelected,
    isSomePageRowsSelected,
    handleToggleAllPageRows,
    handleToggleRow,
  } = useRowSelection({
    data,
    getRowId,
    selectedIds,
    onSelectionChange,
  });

  const showSelectionColumn = Boolean(selectable && getRowId);
  const columnCount = columns.length + (showSelectionColumn ? 1 : 0);

  const availableWidth = showSelectionColumn
    ? Math.max(containerWidth - CHECKBOX_COLUMN_WIDTH, 0)
    : containerWidth;

  const defaultColumnWidth = availableWidth
    ? availableWidth / columns.length
    : MIN_COLUMN_WIDTH;

  const tableWidth =
    columns.reduce((totalWidth, column) => {
      return (
        totalWidth +
        (columnState[column.key]?.width ?? column.width ?? defaultColumnWidth)
      );
    }, 0) + (showSelectionColumn ? CHECKBOX_COLUMN_WIDTH : 0);

  const remainingWidth = containerWidth ? containerWidth - tableWidth : 0;

  return (
    <div
      className={clsx(
        "relative overflow-hidden rounded-xl border border-ui-border bg-ui-surface shadow-sm",
        fillHeight && "flex min-h-0 flex-col",
        className,
      )}
    >
      {toolbar ? (
        <div className="shrink-0 border-b border-ui-border">{toolbar}</div>
      ) : null}

      <div
        className={clsx(
          "relative",
          fillHeight && "flex min-h-0 flex-1 flex-col",
        )}
      >
        {isFetching && !isLoading ? (
          <div className="absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden bg-ui-border">
            <div className="h-full w-1/3 animate-table-fetch bg-ui-accent" />
          </div>
        ) : null}

        {isLoading ? (
          <TableSkeleton columns={columnCount} rows={pageSize} />
        ) : (
          <div
            ref={containerRef}
            className={clsx(
              "overflow-y-auto",
              fillHeight && "min-h-0 flex-1",
              remainingWidth > 0 ? "overflow-x-hidden" : "overflow-x-auto",
            )}
          >
            <Table style={{ width: tableWidth }}>
              <TableHeader>
                <TableRow className="hover:bg-ui-surface" disableRowHover>
                  {showSelectionColumn ? (
                    <TableHead style={{ width: CHECKBOX_COLUMN_WIDTH }}>
                      <Checkbox
                        checked={isAllPageRowsSelected}
                        indeterminate={isSomePageRowsSelected}
                        onChange={handleToggleAllPageRows}
                        disabled={pageRowIds.length === 0}
                        aria-label="Select all rows on this page"
                      />
                    </TableHead>
                  ) : null}

                  {columns.map((column, columnIndex) => {
                    const isLastColumn = columnIndex === columns.length - 1;

                    const width =
                      columnState[column.key]?.width ??
                      column.width ??
                      defaultColumnWidth ??
                      MIN_COLUMN_WIDTH;

                    return (
                      <TableHead
                        title={column.title}
                        style={{
                          width:
                            isLastColumn && remainingWidth > 0
                              ? width + remainingWidth
                              : width,
                        }}
                        key={column.key}
                      >
                        <span className="flex items-center justify-between">
                          <span className="flex items-center truncate">
                            {column.title}
                          </span>

                          <span
                            style={{
                              display: isLastColumn ? "none" : "block",
                            }}
                            onMouseDown={(event) => {
                              startResize(event, column.key, width);
                            }}
                            className="h-5 w-[10px] min-w-fit cursor-ew-resize"
                          >
                            <span className="block h-5 w-[2px] rounded-lg bg-ui-accent/70 hover:bg-ui-accent" />
                          </span>
                        </span>
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>

              <TableBody className="overflow-y-auto">
                {data.length === 0 ? (
                  <DefaultEmptyView length={columnCount} />
                ) : (
                  data.map((row, index) => {
                    const rowId = getRowId?.(row);
                    const isSelected = rowId ? selectedIdSet.has(rowId) : false;

                    return (
                      <TableRow
                        onClick={(event) => onRowClick?.(row, event)}
                        className={clsx({
                          "cursor-pointer": !!onRowClick,
                        })}
                        data-state={isSelected ? "selected" : undefined}
                        key={rowId ?? String(index)}
                      >
                        {showSelectionColumn && rowId ? (
                          <TableCell
                            style={{ width: CHECKBOX_COLUMN_WIDTH }}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Checkbox
                              checked={isSelected}
                              onChange={(checked) =>
                                handleToggleRow(rowId, checked)
                              }
                              aria-label={`Select row ${rowId}`}
                            />
                          </TableCell>
                        ) : null}

                        {columns.map((column) => {
                          return (
                            <TableCell
                              className={clsx("truncate", column.className)}
                              key={column.key}
                            >
                              <span
                                className={clsx({
                                  "flex justify-center pr-[22px]":
                                    column.alignCenter,
                                })}
                              >
                                {column.render ? column.render(row) : null}
                              </span>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {!isLoading && total > 0 ? (
        <div className="shrink-0">
          <TablePagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={onPageChange}
          />
        </div>
      ) : null}
    </div>
  );
};
