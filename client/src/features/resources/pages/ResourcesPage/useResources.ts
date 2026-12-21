import { DEFAULT_PAGE_SIZE } from "@/entities/resource/api/api";
import {
  Criticality,
  Environment,
  Provider,
} from "@/entities/resource/model/types";
import { useGetResources } from "@/entities/resource/queries/useGetResources";
import { useResourceFilters } from "./useResourceFilters";

export const useResources = () => {
  const {
    search,
    debouncedSearch,
    provider,
    environment,
    criticality,
    page,
    setFilters,
  } = useResourceFilters();

  const { data, isLoading, isFetching, isError, error, refetch } =
    useGetResources({
      search: debouncedSearch,
      provider,
      environment,
      criticality,
      page,
    });

  const handleSearchChange = (value: string) => {
    setFilters({ search: value });
  };

  const handleProviderChange = (value: Provider | "") => {
    setFilters({ provider: value });
  };

  const handleEnvironmentChange = (value: Environment | "") => {
    setFilters({ environment: value });
  };

  const handleCriticalityChange = (value: Criticality | "") => {
    setFilters({ criticality: value });
  };

  const handlePageChange = (nextPage: number) => {
    setFilters({ page: nextPage });
  };

  const handleClearFilters = () => {
    setFilters({
      search: "",
      provider: "",
      environment: "",
      criticality: "",
      page: 0,
    });
  };

  return {
    resources: data?.items ?? [],
    total: data?.total ?? 0,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
    filters: {
      search,
      provider,
      environment,
      criticality,
    },
    loadingStates: {
      isLoading,
      isFetching,
      isError,
      error,
    },
    handlers: {
      handleSearchChange,
      handleProviderChange,
      handleEnvironmentChange,
      handleCriticalityChange,
      handlePageChange,
      handleClearFilters,
    },
    refetch,
  };
};
