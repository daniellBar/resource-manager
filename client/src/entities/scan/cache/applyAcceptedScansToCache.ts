import { QueryClient } from "@tanstack/react-query";
import { applyScanUpdateToCache } from "@/entities/resource/cache/applyScanUpdateToCache";
import { InitiateScansResponse } from "../api/types";

export const applyAcceptedScansToCache = (
  queryClient: QueryClient,
  response: InitiateScansResponse,
): void => {
  response.accepted.forEach((scan) => {
    applyScanUpdateToCache(queryClient, scan);
  });
};
