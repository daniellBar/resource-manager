import { HTMLAttributes } from "react";
import clsx from "clsx";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  className?: string;
}

export const Badge = ({ className, children, ...props }: BadgeProps) => {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize tracking-wide",
        className ??
          "border-ui-border bg-ui-raised text-ui-muted",
      )}
      {...props}
    >
      {children}
    </span>
  );
};
