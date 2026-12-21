import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getResources, resourceKeys } from "../api/api";
import { GetResourcesParams } from "../api/types";

export const useGetResources = (params: GetResourcesParams) => {
  return useQuery({
    queryKey: resourceKeys.get(params),
    queryFn: () => getResources(params),
    placeholderData: keepPreviousData,
  });
};
