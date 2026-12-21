import { TableCell, TableRow } from "./TableElements";

interface DefaultEmptyViewProps {
  length: number;
}

export const DefaultEmptyView = ({ length }: DefaultEmptyViewProps) => {
  return (
    <TableRow disableRowHover>
      <TableCell
        colSpan={length}
        className="py-10 text-center text-ui-muted"
      >
        No records found
      </TableCell>
    </TableRow>
  );
};
