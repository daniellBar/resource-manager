import { useMemo } from "react";
import {
  CRITICALITIES,
  ENVIRONMENTS,
  PROVIDERS,
  Criticality,
  Environment,
  Provider,
} from "@/entities/resource/model/types";
import { Button } from "@/shared/ui/Button/Button";
import { SearchInput } from "@/shared/ui/SearchInput/SearchInput";
import { Select } from "@/shared/ui/Select/Select";
import { RESOURCE_TEXTS } from "../../../texts";

const PROVIDER_OPTIONS = PROVIDERS.map((value) => ({
  value,
  label: value.toUpperCase(),
}));

const ENVIRONMENT_OPTIONS = ENVIRONMENTS.map((value) => ({
  value,
  label: value,
}));

const CRITICALITY_OPTIONS = CRITICALITIES.map((value) => ({
  value,
  label: value,
}));

interface FilterBarProps {
  search: string;
  provider: Provider | "";
  environment: Environment | "";
  criticality: Criticality | "";
  onSearchChange: (value: string) => void;
  onProviderChange: (value: Provider | "") => void;
  onEnvironmentChange: (value: Environment | "") => void;
  onCriticalityChange: (value: Criticality | "") => void;
  onClearFilters: () => void;
}

export const FilterBar = ({
  search,
  provider,
  environment,
  criticality,
  onSearchChange,
  onProviderChange,
  onEnvironmentChange,
  onCriticalityChange,
  onClearFilters,
}: FilterBarProps) => {
  const hasActiveFilters = useMemo(
    () => Boolean(search || provider || environment || criticality),
    [search, provider, environment, criticality],
  );

  return (
    <div className="flex flex-wrap items-end gap-3">
      <SearchInput
        className="max-w-sm"
        value={search}
        onChange={onSearchChange}
        placeholder={RESOURCE_TEXTS.SEARCH_PLACEHOLDER}
      />
      <Select
        label={RESOURCE_TEXTS.PROVIDER_LABEL}
        value={provider}
        options={PROVIDER_OPTIONS}
        placeholder={RESOURCE_TEXTS.ALL_PROVIDERS}
        onChange={onProviderChange}
      />
      <Select
        label={RESOURCE_TEXTS.ENVIRONMENT_LABEL}
        value={environment}
        options={ENVIRONMENT_OPTIONS}
        placeholder={RESOURCE_TEXTS.ALL_ENVIRONMENTS}
        onChange={onEnvironmentChange}
      />
      <Select
        label={RESOURCE_TEXTS.CRITICALITY_LABEL}
        value={criticality}
        options={CRITICALITY_OPTIONS}
        placeholder={RESOURCE_TEXTS.ALL_CRITICALITIES}
        onChange={onCriticalityChange}
      />
      {hasActiveFilters ? (
        <div className="flex h-10 items-center">
          <Button buttonType="secondary" size="sm" onClick={onClearFilters}>
            {RESOURCE_TEXTS.CLEAR_FILTERS}
          </Button>
        </div>
      ) : null}
    </div>
  );
};
