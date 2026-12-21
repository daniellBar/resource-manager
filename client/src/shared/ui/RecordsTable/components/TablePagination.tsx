import { Button } from "../../Button/Button";

interface TablePaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export const TablePagination = ({
  page,
  pageSize,
  total,
  onPageChange,
}: TablePaginationProps) => {
  const start = total === 0 ? 0 : page * pageSize + 1;
  const end = Math.min((page + 1) * pageSize, total);
  const isFirstPage = page <= 0;
  const isLastPage = end >= total;

  return (
    <div className="flex items-center justify-between gap-4 border-t border-ui-border px-4 py-3">
      <p className="text-sm text-ui-muted">
        {start}–{end} of {total}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          buttonType="ghost"
          size="sm"
          disabled={isFirstPage}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          type="button"
          buttonType="ghost"
          size="sm"
          disabled={isLastPage}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
};
