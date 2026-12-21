interface TableSkeletonProps {
  columns?: number;
  rows?: number;
}

export const TableSkeleton = ({
  columns = 5,
  rows = 5,
}: TableSkeletonProps) => {
  return (
    <div className="p-4" aria-hidden>
      <div className="mb-4 flex h-10 gap-3">
        {Array.from({ length: columns }).map((_, index) => (
          <div
            key={index}
            className="h-4 flex-1 animate-pulse rounded bg-ui-raised"
          />
        ))}
      </div>
      <div className="flex flex-col gap-2">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="h-10 animate-pulse rounded bg-ui-raised"
          />
        ))}
      </div>
    </div>
  );
};
