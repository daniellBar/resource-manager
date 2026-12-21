import { z } from "zod";
import { SCAN_STATUSES } from "./types";

export const SCAN_UPDATED_EVENT = "scan.updated";

const scanUpdatedEventSchema = z.object({
  scanId: z.string().min(1),
  resourceId: z.string().min(1),
  status: z.enum(SCAN_STATUSES),
  openIssues: z.number().int().nonnegative(),
  lastScannedAt: z.string().nullable(),
  scanRevision: z.number().int().nonnegative(),
  updatedAt: z.string(),
});

export type ScanUpdatedEvent = z.infer<typeof scanUpdatedEventSchema>;

export const parseScanUpdatedEvent = (
  data: string,
): ScanUpdatedEvent | null => {
  let payload;
  try {
    payload = JSON.parse(data);
  } catch {
    return null;
  }
  const result = scanUpdatedEventSchema.safeParse(payload);
  return result.success ? result.data : null;
};
