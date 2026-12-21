import { ChangeEvent } from "react";
import clsx from "clsx";
import { SearchIcon } from "../icons/SearchIcon";

interface SearchInputProps {
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

export const SearchInput = ({
  value,
  placeholder = "Search...",
  onChange,
  disabled = false,
  className,
}: SearchInputProps) => {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
  };

  return (
    <div className={clsx("relative w-full min-w-[200px]", className)}>
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ui-muted">
        <SearchIcon />
      </span>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={handleChange}
        disabled={disabled}
        className={clsx(
          "w-full rounded-lg border border-ui-border bg-ui-surface py-2.5 pl-10 pr-3 text-sm text-ui-text",
          "placeholder:text-ui-muted",
          "transition-colors",
          "focus:border-ui-accent focus:outline-none focus:ring-2 focus:ring-ui-accent/20",
          "disabled:cursor-not-allowed disabled:opacity-50",
        )}
      />
    </div>
  );
};
