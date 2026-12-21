import { NotFoundError } from "../../errors/app-error";
import { findResourceById, findResources } from "./resources.repository";
import type { ListResourcesQuery, Resource, ResourceList } from "./resources.types";

export const listResources = async (query: ListResourcesQuery): Promise<ResourceList> => {
  return findResources(query);
};

export const getResource = async (id: string): Promise<Resource> => {
  const resource = await findResourceById(id);
  if (resource === null) {
    throw new NotFoundError("Resource not found");
  }
  return resource;
};
