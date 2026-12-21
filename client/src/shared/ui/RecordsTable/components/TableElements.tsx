import clsx from "clsx";
import * as React from "react";

const Table = React.forwardRef<
  HTMLTableElement,
  React.HTMLAttributes<HTMLTableElement>
>(({ className, ...props }, ref) => (
  <table
    ref={ref}
    className={clsx("table-fixed caption-bottom", className)}
    {...props}
  />
));
Table.displayName = "Table";

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={clsx(
      'sticky top-0 z-10 bg-ui-raised after:absolute after:bottom-0 after:left-0 after:right-0 after:h-px after:bg-ui-border after:content-[""] [&_tr]:border-b [&_tr]:border-ui-border',
      className,
    )}
    {...props}
  />
));
TableHeader.displayName = "TableHeader";

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody
    ref={ref}
    className={clsx("[&_tr:last-child]:border-0", className)}
    {...props}
  />
));
TableBody.displayName = "TableBody";

const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement> & { disableRowHover?: boolean }
>(({ className, disableRowHover, ...props }, ref) => (
  <tr
    ref={ref}
    className={clsx(
      "group relative h-[50px] border-ui-border transition-colors odd:bg-ui-surface even:bg-ui-raised/60",
      "data-[state=selected]:bg-ui-accent/10 data-[state=selected]:odd:bg-ui-accent/10 data-[state=selected]:even:bg-ui-accent/10",
      className,
      {
        "hover:bg-ui-raised data-[state=selected]:hover:bg-ui-accent/15":
          !disableRowHover,
      },
    )}
    {...props}
  />
));
TableRow.displayName = "TableRow";

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={clsx(
      "h-10 truncate bg-ui-raised px-2 text-left align-middle text-sm font-medium text-ui-muted [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
      className,
    )}
    {...props}
  />
));
TableHead.displayName = "TableHead";

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={clsx(
      "px-2 py-1.5 align-middle text-sm text-ui-text [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
      className,
    )}
    {...props}
  />
));
TableCell.displayName = "TableCell";

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow };
