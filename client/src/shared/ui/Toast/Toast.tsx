import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { CloseIcon } from "../icons/CloseIcon";

export type ToastVariant = "success" | "info" | "warning" | "error";

export interface ToastInput {
  variant: ToastVariant;
  title: string;
  message?: string;
}

interface ToastItem extends ToastInput {
  id: number;
}

interface ToastContextValue {
  notify: (toast: ToastInput) => void;
}

const TOAST_DURATION_MS = 6000;
const MAX_VISIBLE_TOASTS = 4;

const variantClassName: Record<ToastVariant, string> = {
  success: "border-ui-teal/40 bg-ui-surface before:bg-ui-teal",
  info: "border-ui-accent/40 bg-ui-surface before:bg-ui-accent",
  warning: "border-amber-500/40 bg-ui-surface before:bg-amber-500",
  error: "border-red-500/40 bg-ui-surface before:bg-red-500",
};

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = () => {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used within <ToastProvider>");
  }

  return context;
};

interface ToastCardProps {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}

const ToastCard = ({ toast, onDismiss }: ToastCardProps) => {
  const { id, variant, title, message } = toast;

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [id, onDismiss]);

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={clsx(
        "pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border py-3 pl-5 pr-3 shadow-lg",
        "before:absolute before:inset-y-0 before:left-0 before:w-1",
        variantClassName[variant],
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-medium text-ui-text">{title}</p>
        {message ? <p className="text-sm text-ui-muted">{message}</p> : null}
      </div>

      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(id)}
        className="rounded-sm text-ui-muted transition-colors hover:text-ui-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/50"
      >
        <CloseIcon />
      </button>
    </div>
  );
};

interface ToastProviderProps {
  children: ReactNode;
}

export const ToastProvider = ({ children }: ToastProviderProps) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((toast: ToastInput) => {
    nextId.current += 1;
    const item = { ...toast, id: nextId.current };
    setToasts((current) => [...current, item].slice(-MAX_VISIBLE_TOASTS));
  }, []);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div
          aria-label="Notifications"
          className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2"
        >
          {toasts.map((toast) => (
            <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
};
