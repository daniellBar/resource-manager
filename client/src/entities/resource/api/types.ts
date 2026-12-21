import { Criticality, Environment, Provider, Resource } from "../model/types";

export interface GetResourcesParams {
  search?: string;
  provider?: Provider | "";
  environment?: Environment | "";
  criticality?: Criticality | "";
  page?: number;
  pageSize?: number;
}

export interface ResourceListApiResponse {
  data: Resource[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
  };
}

export interface GetResourcesResponse {
  items: Resource[];
  total: number;
}
