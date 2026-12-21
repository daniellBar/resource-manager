import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CRITICALITIES,
  ENVIRONMENTS,
  PROVIDERS,
} from "@/entities/resource/model/types";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { ResourceFilters } from "./types";

const SEARCH_DEBOUNCE_MS = 300;

const parseAllowedValue = <T extends string>(
  value: string | null,
  allowed: readonly T[],
): T | "" => {
  if (value && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }

  return "";
};

const parsePage = (value: string | null): number => {
  if (!value) {
    return 0;
  }

  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 0;
};

const setOrDelete = (params: URLSearchParams, key: string, value: string) => {
  if (value) {
    params.set(key, value);
  } else {
    params.delete(key);
  }
};

export const useResourceFilters = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") ?? "";
  const provider = parseAllowedValue(searchParams.get("provider"), PROVIDERS);
  const environment = parseAllowedValue(
    searchParams.get("environment"),
    ENVIRONMENTS,
  );
  const criticality = parseAllowedValue(
    searchParams.get("criticality"),
    CRITICALITIES,
  );
  const page = parsePage(searchParams.get("page"));

  const debouncedSearch = useDebounce(search, SEARCH_DEBOUNCE_MS);

  const setFilters = useCallback(
    (filters: Partial<ResourceFilters>) => {
      setSearchParams((params) => {
        const nextParams = new URLSearchParams(params);
        const resetsPage =
          filters.search !== undefined ||
          filters.provider !== undefined ||
          filters.environment !== undefined ||
          filters.criticality !== undefined;

        if (filters.search !== undefined) {
          setOrDelete(nextParams, "search", filters.search);
        }

        if (filters.provider !== undefined) {
          setOrDelete(nextParams, "provider", filters.provider);
        }

        if (filters.environment !== undefined) {
          setOrDelete(nextParams, "environment", filters.environment);
        }

        if (filters.criticality !== undefined) {
          setOrDelete(nextParams, "criticality", filters.criticality);
        }

        if (filters.page !== undefined) {
          if (filters.page > 0) {
            nextParams.set("page", String(filters.page));
          } else {
            nextParams.delete("page");
          }
        } else if (resetsPage) {
          nextParams.delete("page");
        }

        return nextParams;
      });
    },
    [setSearchParams],
  );

  return {
    search,
    debouncedSearch,
    provider,
    environment,
    criticality,
    page,
    setFilters,
  };
};
