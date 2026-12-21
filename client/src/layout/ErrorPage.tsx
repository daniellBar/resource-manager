import { useEffect } from "react";
import {
  isRouteErrorResponse,
  useNavigate,
  useRouteError,
} from "react-router-dom";
import { ROUTES } from "@/router/routes";
import { Button } from "@/shared/ui/Button/Button";
import { LAYOUT_TEXTS } from "./texts";

interface ErrorStateProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}

const ErrorState = ({
  title,
  description,
  actionLabel,
  onAction,
}: ErrorStateProps) => {
  return (
    <div
      role="alert"
      className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center"
    >
      <h1 className="text-2xl font-medium text-ui-text">{title}</h1>
      <p className="max-w-md text-sm text-ui-muted">{description}</p>
      <Button buttonType="primary" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
};

export const NotFoundPage = () => {
  const navigate = useNavigate();

  return (
    <ErrorState
      title={LAYOUT_TEXTS.NOT_FOUND_TITLE}
      description={LAYOUT_TEXTS.NOT_FOUND_DESCRIPTION}
      actionLabel={LAYOUT_TEXTS.BACK_TO_RESOURCES}
      onAction={() => navigate(ROUTES.RESOURCES)}
    />
  );
};

export const ErrorPage = () => {
  const error = useRouteError();

  useEffect(() => {
    console.error(error);
  }, [error]);

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />;
  }

  return (
    <ErrorState
      title={LAYOUT_TEXTS.ERROR_TITLE}
      description={LAYOUT_TEXTS.ERROR_DESCRIPTION}
      actionLabel={LAYOUT_TEXTS.RELOAD_PAGE}
      onAction={() => window.location.reload()}
    />
  );
};

export const RootErrorPage = () => {
  return (
    <div className="flex h-dvh flex-col bg-ui-bg text-ui-text">
      <ErrorPage />
    </div>
  );
};
