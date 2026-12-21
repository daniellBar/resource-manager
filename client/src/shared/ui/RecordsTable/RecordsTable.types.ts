import { ReactNode } from "react";

export interface ColumnDefinition<T> {
  key: string;
  title?: string;
  render?: (record: T) => ReactNode;
  className?: string;
  width?: number;
  alignCenter?: boolean;
}

interface RecordsTableBaseProps<T> {
  tableId: string;
  columns: ColumnDefinition<T>[];
  data: T[];
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  isFetching?: boolean;
  onRowClick?: (record: T, e: React.MouseEvent) => void;
  toolbar?: ReactNode;
  fillHeight?: boolean;
}

type RecordsTableSelectionProps<T> =
  | {
      selectable?: false;
    }
  | {
      selectable: true;
      getRowId: (row: T) => string;
      selectedIds?: string[];
      onSelectionChange?: (ids: string[]) => void;
    };

export type RecordTableProps<T> = RecordsTableBaseProps<T> &
  RecordsTableSelectionProps<T>;

export interface ColumnState {
  [key: string]: {
    width?: number;
  };
}
