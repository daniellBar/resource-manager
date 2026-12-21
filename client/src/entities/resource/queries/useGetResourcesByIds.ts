import { useQuery } from "@tanstack/react-query";
import { getResourcesByIds, resourceKeys } from "../api/api";

export const useGetResourcesByIds = (ids: string[]) => {
  return useQuery({
    queryKey: resourceKeys.byIds(ids),
    queryFn: () => getResourcesByIds(ids),
    enabled: ids.length > 0,
  });
};
