import { useMutation, useQueryClient } from "@tanstack/react-query";
import { initiateScans } from "../api/api";
import { applyAcceptedScansToCache } from "../cache/applyAcceptedScansToCache";

export const useInitiateScans = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: initiateScans,
    onSuccess: (response) => {
      applyAcceptedScansToCache(queryClient, response);
    },
  });
};
