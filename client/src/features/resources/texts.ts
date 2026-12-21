export const RESOURCE_TEXTS = {
  PAGE_TITLE: "Resources",
  PAGE_DESCRIPTION: "Manage cloud resources and monitor security scan results.",
  SEARCH_PLACEHOLDER: "Search by name...",
  ALL_PROVIDERS: "All providers",
  ALL_ENVIRONMENTS: "All environments",
  ALL_CRITICALITIES: "All criticalities",
  PROVIDER_LABEL: "Provider",
  ENVIRONMENT_LABEL: "Environment",
  CRITICALITY_LABEL: "Criticality",
  CLEAR_FILTERS: "Clear filters",

  SELECTED_COUNT: (count: number) =>
    count === 1 ? "1 selected" : `${count} selected`,
  START_SCAN: "Start scan",
  START_SCAN_COUNT: (count: number) => `Start scan (${count})`,
  CLEAR_SELECTION: "Clear selection",

  ERROR_LOADING_RESOURCES: "Failed to load resources.",

  SCAN_STATUS_LABELS: {
    PENDING: "Pending",
    IN_PROGRESS: "In progress",
    SUCCEEDED: "Succeeded",
    FAILED: "Failed",
  },
  SCAN_STATUS_NOT_SCANNED: "Not scanned",
  LAST_SCANNED_NEVER: "Never",
} as const;

const countResources = (count: number) =>
  count === 1 ? "1 resource" : `${count} resources`;

export const SCAN_NOTIFICATION_TEXTS = {
  QUEUED_TITLE: "Scans queued",
  PARTIALLY_QUEUED_TITLE: "Scans partially queued",
  NOT_QUEUED_TITLE: "No scans queued",
  FAILED_TITLE: "Could not start scans",
  FAILED_FALLBACK: "Something went wrong while starting the scans.",

  BACKGROUND_NOTE:
    "Scans run in the background, so results appear once they complete.",

  QUEUED_MESSAGE: (accepted: number) =>
    `${countResources(accepted)} queued for scanning.`,
  PARTIALLY_QUEUED_MESSAGE: (
    accepted: number,
    skipped: number,
    reasons: string,
  ) => `${accepted} queued, ${skipped} skipped (${reasons}).`,
  NOT_QUEUED_MESSAGE: (skipped: number, reasons: string) =>
    `${countResources(skipped)} skipped (${reasons}).`,
  NOT_QUEUED_EMPTY_MESSAGE: "No resources were eligible for scanning.",

  SKIP_REASON_ALREADY_ACTIVE: (count: number) =>
    `${count} already ${count === 1 ? "has" : "have"} an active scan`,
  SKIP_REASON_NOT_FOUND: (count: number) =>
    `${count} no longer ${count === 1 ? "exists" : "exist"}`,
} as const;
