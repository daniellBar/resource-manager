import clsx from "clsx";

interface LoadingSpinnerProps {
  className?: string;
}

export const LoadingSpinner = ({ className }: LoadingSpinnerProps) => {
  return (
    <div className={clsx("flex items-center justify-center p-8", className)}>
      <span
        role="status"
        aria-label="Loading"
        className="inline-block h-10 w-10 animate-spin rounded-full border-2 border-ui-accent border-t-transparent"
      />
    </div>
  );
};
