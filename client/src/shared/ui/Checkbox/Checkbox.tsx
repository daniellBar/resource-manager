import { InputHTMLAttributes, useEffect, useId, useRef } from "react";
import clsx from "clsx";
import { CheckIcon } from "../icons/CheckIcon";
import { MinusIcon } from "../icons/MinusIcon";

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "onChange" | "size" | "type"
> {
  indeterminate?: boolean;
  onChange?: (checked: boolean) => void;
}

export const Checkbox = ({
  checked = false,
  indeterminate = false,
  onChange,
  disabled = false,
  className,
  id,
  "aria-label": ariaLabel,
  ...props
}: CheckboxProps) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  const filled = checked || indeterminate;

  return (
    <label
      htmlFor={inputId}
      className={clsx(
        "inline-flex cursor-pointer items-center",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <span className="relative inline-flex h-4 w-4 items-center justify-center">
        <input
          {...props}
          ref={inputRef}
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={ariaLabel}
          onChange={(event) => onChange?.(event.target.checked)}
          className={clsx(
            "h-4 w-4 cursor-pointer appearance-none rounded border transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-ui-bg",
            "disabled:cursor-not-allowed",
            filled
              ? "border-ui-accent bg-ui-accent"
              : "border-ui-border bg-ui-surface",
          )}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-white"
        >
          {indeterminate ? <MinusIcon /> : checked ? <CheckIcon /> : null}
        </span>
      </span>
    </label>
  );
};
