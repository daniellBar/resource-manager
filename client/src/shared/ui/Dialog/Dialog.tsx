import {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { CloseIcon } from "../icons/CloseIcon";

interface DialogContextValue {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titleId: string;
  descriptionId: string;
}

const DialogContext = createContext<DialogContextValue | null>(null);

const useDialogContext = () => {
  const context = useContext(DialogContext);

  if (!context) {
    throw new Error("Dialog components must be used within <Dialog>");
  }

  return context;
};

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}

export const Dialog = ({ open, onOpenChange, children }: DialogProps) => {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <DialogContext.Provider
      value={{
        open,
        onOpenChange,
        titleId,
        descriptionId,
      }}
    >
      {children}
    </DialogContext.Provider>
  );
};

interface DialogContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export const DialogContent = ({
  children,
  className,
  ...props
}: DialogContentProps) => {
  const { open, onOpenChange, titleId, descriptionId } = useDialogContext();

  const contentRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const onOpenChangeRef = useRef(onOpenChange);

  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    if (!open) return;

    previousActiveElement.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    contentRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChangeRef.current(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);

      previousActiveElement.current?.focus();
      previousActiveElement.current = null;
    };
  }, [open]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/40"
        onClick={() => onOpenChange(false)}
      />

      <div
        ref={contentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className={clsx(
          "fixed left-1/2 top-1/2 z-50 grid w-full max-w-lg",
          "-translate-x-1/2 -translate-y-1/2 gap-4",
          "rounded-xl border border-ui-border",
          "bg-ui-surface p-6 text-ui-text shadow-xl",
          "focus:outline-none",
          className,
        )}
        {...props}
      >
        {children}

        <button
          type="button"
          aria-label="Close"
          onClick={() => onOpenChange(false)}
          className={clsx(
            "absolute right-4 top-4 rounded-sm",
            "text-ui-muted transition-colors",
            "hover:text-ui-text",
            "focus-visible:outline-none",
            "focus-visible:ring-2",
            "focus-visible:ring-ui-accent/50",
          )}
        >
          <CloseIcon />
        </button>
      </div>
    </div>,
    document.body,
  );
};

export const DialogHeader = ({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) => {
  return (
    <div
      className={clsx(
        "flex flex-col space-y-1.5 text-center sm:text-left",
        className,
      )}
      {...props}
    />
  );
};

export const DialogTitle = ({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) => {
  const { titleId } = useDialogContext();

  return (
    <h2
      id={titleId}
      className={clsx(
        "text-lg font-semibold leading-none tracking-tight text-ui-text",
        className,
      )}
      {...props}
    />
  );
};

export const DialogDescription = ({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) => {
  const { descriptionId } = useDialogContext();

  return (
    <p
      id={descriptionId}
      className={clsx("text-sm text-ui-muted", className)}
      {...props}
    />
  );
};

export const DialogFooter = ({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) => {
  return (
    <div
      className={clsx(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
};

export const DialogClose = ({
  className,
  children,
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) => {
  const { onOpenChange } = useDialogContext();

  return (
    <button
      type="button"
      {...props}
      className={className}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          onOpenChange(false);
        }
      }}
    >
      {children}
    </button>
  );
};
