import { z } from "zod";

const MAX_SCAN_RESOURCE_IDS = 100;

export const initiateScansBodySchema = z.object({
  resourceIds: z
    .array(z.string().trim().min(1).max(100))
    .min(1)
    .max(MAX_SCAN_RESOURCE_IDS)
    .transform((ids) => [...new Set(ids)]),
});

export const scanIdParamsSchema = z.object({
  id: z.string().trim().uuid(),
});
