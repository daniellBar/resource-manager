import { apiGet } from "@/shared/api/http";
import { createChunks } from "@/shared/utils/createChunks";
import { Resource } from "../model/types";
import { MAX_IDS_PER_REQUEST, RESOURCES_PATH } from "./endpoints";
import {
  GetResourcesParams,
  GetResourcesResponse,
  ResourceListApiResponse,
} from "./types";

export const DEFAULT_PAGE_SIZE = 10;

export const resourceKeys = {
  all: ["resources"] as const,
  lists: () => [...resourceKeys.all, "list"] as const,
  allByIds: () => [...resourceKeys.all, "byIds"] as const,
  get: (params: GetResourcesParams) =>
    [...resourceKeys.all, "list", params] as const,
  byIds: (ids: string[]) => [...resourceKeys.all, "byIds", ids] as const,
};

const setIfPresent = (params: URLSearchParams, key: string, value: string) => {
  if (value) {
    params.set(key, value);
  }
};

export const getResources = async ({
  search = "",
  provider = "",
  environment = "",
  criticality = "",
  page = 0,
  pageSize = DEFAULT_PAGE_SIZE,
}: GetResourcesParams = {}): Promise<GetResourcesResponse> => {
  const searchParams = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });

  setIfPresent(searchParams, "search", search.trim());
  setIfPresent(searchParams, "provider", provider);
  setIfPresent(searchParams, "environment", environment);
  setIfPresent(searchParams, "criticality", criticality);

  const response = await apiGet<ResourceListApiResponse>(
    RESOURCES_PATH,
    searchParams,
  );

  return {
    items: response.data,
    total: response.meta.total,
  };
};

export const getResourcesByIds = async (ids: string[]): Promise<Resource[]> => {
  if (ids.length === 0) {
    return [];
  }

  const pages = await Promise.all(
    createChunks(ids, MAX_IDS_PER_REQUEST).map((chunk) => {
      const searchParams = new URLSearchParams({
        ids: chunk.join(","),
        pageSize: String(chunk.length),
      });
      return apiGet<ResourceListApiResponse>(RESOURCES_PATH, searchParams);
    }),
  );

  return pages.flatMap((page) => page.data);
};
