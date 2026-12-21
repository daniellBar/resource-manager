import {
  Criticality,
  Environment,
  Provider,
} from "@/entities/resource/model/types";

export interface ResourceFilters {
  search: string;
  provider: Provider | "";
  environment: Environment | "";
  criticality: Criticality | "";
  page: number;
}
