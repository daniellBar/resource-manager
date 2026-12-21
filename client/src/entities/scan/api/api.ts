import { apiPost } from "@/shared/api/http";
import { createChunks } from "@/shared/utils/createChunks";
import { MAX_RESOURCE_IDS_PER_REQUEST, SCANS_PATH } from "./endpoints";
import { InitiateScansRequest, InitiateScansResponse } from "./types";

const NO_SCANS_ACCEPTED_STATUS = 409;

export const initiateScans = async ({
  resourceIds,
}: InitiateScansRequest): Promise<InitiateScansResponse> => {
  const responses = await Promise.all(
    createChunks(resourceIds, MAX_RESOURCE_IDS_PER_REQUEST).map((chunk) =>
      apiPost<InitiateScansResponse>(SCANS_PATH, { resourceIds: chunk }, [
        NO_SCANS_ACCEPTED_STATUS,
      ]),
    ),
  );

  return {
    accepted: responses.flatMap((response) => response.accepted),
    skipped: responses.flatMap((response) => response.skipped),
  };
};
