import { ButtonHTMLAttributes, ReactNode } from "react";
import clsx from "clsx";

export type ButtonType = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  buttonType?: ButtonType;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const sizeClassName: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-9 px-4 text-sm",
  lg: "h-10 px-5 text-sm",
  icon: "h-9 w-9 p-0",
};

const typeClassName: Record<ButtonType, string> = {
  primary:
    "bg-ui-accent text-white shadow-sm hover:bg-ui-accent/90 disabled:bg-ui-accent/40",
  secondary:
    "border border-ui-accent text-ui-accent hover:bg-ui-accent/10 disabled:border-ui-border disabled:text-ui-muted",
  ghost:
    "bg-transparent text-ui-muted hover:bg-ui-raised hover:text-ui-text",
};

export const Button = ({
  buttonType = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  className,
  children,
  ...props
}: ButtonProps) => {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/50",
        "disabled:pointer-events-none disabled:opacity-50",
        sizeClassName[size],
        typeClassName[buttonType],
        className,
      )}
      disabled={disabled || loading}
      data-testid="button"
      {...props}
    >
      {loading ? (
        <span
          aria-hidden
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        icon
      )}
      {children}
    </button>
  );
};
