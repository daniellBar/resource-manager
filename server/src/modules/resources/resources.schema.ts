import { z } from "zod";
import {
  CRITICALITIES,
  ENVIRONMENTS,
  PROVIDERS,
  SORT_FIELDS,
  SORT_ORDERS,
} from "./resources.types";

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

const blankToUndefined = (value: unknown) => (value === "" ? undefined : value);

const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(blankToUndefined, z.enum(values).optional());

const idList = z.preprocess(
  (value) => {
    if (value === undefined || value === "") {
      return undefined;
    }
    if (typeof value !== "string") {
      return value;
    }
    const ids = value
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id.length > 0);
    return ids.length > 0 ? ids : undefined;
  },
  z.array(z.string().min(1).max(100)).max(100).optional()
);

export const listResourcesQuerySchema = z
  .object({
    search: z.string().trim().max(200).optional().default(""),
    provider: optionalEnum(PROVIDERS),
    environment: optionalEnum(ENVIRONMENTS),
    criticality: optionalEnum(CRITICALITIES),
    ids: idList,
    sortBy: optionalEnum(SORT_FIELDS),
    sortOrder: optionalEnum(SORT_ORDERS),
    page: z.coerce.number().int().min(0).optional().default(0),
    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_PAGE_SIZE)
      .optional()
      .default(DEFAULT_PAGE_SIZE),
  })
  .superRefine((query, ctx) => {
    if (query.sortOrder !== undefined && query.sortBy === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["sortOrder"],
        message: "sortOrder requires sortBy",
      });
    }
  })
  .transform((query) => ({
    ...query,
    sortOrder: query.sortOrder ?? "asc",
  }));

export const resourceIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(100),
});
