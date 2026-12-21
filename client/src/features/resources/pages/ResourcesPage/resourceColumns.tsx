import {
  Criticality,
  Environment,
  Resource,
} from "@/entities/resource/model/types";
import { Badge } from "@/shared/ui/Badge/Badge";
import { ColumnDefinition } from "@/shared/ui/RecordsTable/RecordsTable.types";
import { formatDateTime } from "@/shared/utils/formatDateTime";
import { RESOURCE_TEXTS } from "../../texts";
import { ResourceTags } from "./components/ResourceTags";
import { ScanStatusBadge } from "./components/ScanStatusBadge";

const environmentBadgeClassName: Record<Environment, string> = {
  production:
    "border-environment-production/40 bg-environment-production/15 text-slate-600",
  staging:
    "border-environment-staging/40 bg-environment-staging/15 text-environment-staging",
  development:
    "border-environment-development/40 bg-environment-development/15 text-environment-development",
};

const criticalityBadgeClassName: Record<Criticality, string> = {
  low: "border-criticality-low/40 bg-criticality-low/15 text-criticality-low",
  medium:
    "border-criticality-medium/40 bg-criticality-medium/15 text-criticality-medium",
  high: "border-criticality-high/40 bg-criticality-high/15 text-criticality-high",
  critical:
    "border-criticality-critical/40 bg-criticality-critical/15 text-criticality-critical",
};

export const resourceColumns: ColumnDefinition<Resource>[] = [
  {
    key: "name",
    title: "Name",
    render: ({ name, owner }) => (
      <span className="flex flex-col">
        <span className="truncate text-ui-text">{name}</span>
        <span className="truncate text-xs text-ui-muted">{owner}</span>
      </span>
    ),
  },
  {
    key: "provider",
    title: "Provider",
    render: ({ provider }) => provider.toUpperCase(),
  },
  {
    key: "openIssues",
    title: "Open issues",
    alignCenter: true,
    render: ({ openIssues }) => openIssues,
  },
  {
    key: "scanStatus",
    title: "Scan status",
    width: 140,
    render: ({ scanStatus }) => <ScanStatusBadge status={scanStatus} />,
  },
  {
    key: "lastScannedAt",
    title: "Last scanned",
    width: 170,
    render: ({ lastScannedAt }) => {
      const formatted = lastScannedAt ? formatDateTime(lastScannedAt) : null;

      return formatted ? (
        <span className="text-ui-text">{formatted}</span>
      ) : (
        <span className="text-ui-muted">
          {RESOURCE_TEXTS.LAST_SCANNED_NEVER}
        </span>
      );
    },
  },
  {
    key: "region",
    title: "Region",
    render: ({ region }) => region,
  },
  {
    key: "type",
    title: "Type",
    render: ({ type }) => type,
  },
  {
    key: "tags",
    title: "Tags",
    render: ({ tags }) => <ResourceTags tags={tags} />,
  },
  {
    key: "environment",
    title: "Environment",
    render: ({ environment }) => (
      <Badge className={environmentBadgeClassName[environment]}>
        {environment}
      </Badge>
    ),
  },
  {
    key: "criticality",
    title: "Criticality",
    render: ({ criticality }) => (
      <Badge className={criticalityBadgeClassName[criticality]}>
        {criticality}
      </Badge>
    ),
  },
];
