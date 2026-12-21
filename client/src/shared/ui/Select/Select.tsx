import { ChangeEvent, useId } from "react";
import clsx from "clsx";
import { ChevronDownIcon } from "../icons/ChevronDownIcon";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  label?: string;
  value: T;
  options: SelectOption<T>[];
  placeholder?: string;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

export const Select = <T extends string>({
  label,
  value,
  options,
  placeholder,
  onChange,
  disabled = false,
  className,
}: SelectProps<T>) => {
  const selectId = useId();

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    onChange(event.target.value as T);
  };

  return (
    <div className={clsx("flex min-w-[150px] flex-col gap-1.5", className)}>
      {label ? (
        <label
          htmlFor={selectId}
          className="text-sm font-medium text-ui-muted"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={selectId}
          value={value}
          onChange={handleChange}
          disabled={disabled}
          className={clsx(
            "w-full appearance-none rounded-lg border border-ui-border bg-ui-surface py-2.5 pl-3 pr-10 text-sm text-ui-text",
            "cursor-pointer transition-colors",
            "focus:border-ui-accent focus:outline-none focus:ring-2 focus:ring-ui-accent/20",
            "disabled:cursor-not-allowed disabled:opacity-50",
          )}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              className="bg-ui-raised text-ui-text"
            >
              {option.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-ui-muted">
          <ChevronDownIcon />
        </span>
      </div>
    </div>
  );
};
