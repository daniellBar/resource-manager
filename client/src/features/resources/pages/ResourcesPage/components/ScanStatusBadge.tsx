import { ScanStatus } from "@/entities/scan/model/types";
import { Badge } from "@/shared/ui/Badge/Badge";
import { RESOURCE_TEXTS } from "../../../texts";

const scanStatusBadgeClassName: Record<ScanStatus, string> = {
  PENDING: "border-amber-500/40 bg-amber-500/15 normal-case text-amber-600",
  IN_PROGRESS: "border-ui-accent/40 bg-ui-accent/15 normal-case text-ui-accent",
  SUCCEEDED: "border-ui-teal/40 bg-ui-teal/15 normal-case text-ui-teal",
  FAILED: "border-red-500/40 bg-red-500/15 normal-case text-red-500",
};

interface ScanStatusBadgeProps {
  status: ScanStatus | null;
}

export const ScanStatusBadge = ({ status }: ScanStatusBadgeProps) => {
  if (status === null) {
    return (
      <Badge className="border-ui-border bg-ui-raised normal-case text-ui-muted">
        {RESOURCE_TEXTS.SCAN_STATUS_NOT_SCANNED}
      </Badge>
    );
  }

  return (
    <Badge className={scanStatusBadgeClassName[status]}>
      {status === "IN_PROGRESS" ? (
        <span
          aria-hidden
          className="mr-1.5 inline-block h-2.5 w-2.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
      {RESOURCE_TEXTS.SCAN_STATUS_LABELS[status]}
    </Badge>
  );
};
