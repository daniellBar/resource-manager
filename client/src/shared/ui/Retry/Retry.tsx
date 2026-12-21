import { Button } from "../Button/Button";

interface RetryProps {
  message: string;
  onRetry?: () => void;
}

export const Retry = ({ message, onRetry }: RetryProps) => {
  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="m-0 whitespace-pre-wrap break-words text-base leading-relaxed text-ui-muted">
        {message}
      </p>
      <Button buttonType="primary" onClick={handleRetry}>
        Retry
      </Button>
    </div>
  );
};
