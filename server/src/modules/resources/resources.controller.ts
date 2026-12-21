import type { Request, Response } from "express";
import { listResourcesQuerySchema, resourceIdParamsSchema } from "./resources.schema";
import { getResource, listResources } from "./resources.service";

export const listResourcesHandler = async (req: Request, res: Response): Promise<void> => {
  const query = listResourcesQuerySchema.parse(req.query);
  const result = await listResources(query);

  res.status(200).json({
    data: result.items,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total: result.total,
    },
  });
};

export const getResourceHandler = async (req: Request, res: Response): Promise<void> => {
  const { id } = resourceIdParamsSchema.parse(req.params);
  const resource = await getResource(id);

  res.status(200).json({ data: resource });
};
