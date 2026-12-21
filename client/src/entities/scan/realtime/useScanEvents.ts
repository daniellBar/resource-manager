import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { resourceKeys } from "@/entities/resource/api/api";
import { applyScanUpdateToCache } from "@/entities/resource/cache/applyScanUpdateToCache";
import { apiEventStream } from "@/shared/realtime/apiEventStream";
import { parseScanUpdatedEvent, SCAN_UPDATED_EVENT } from "../model/scanEvents";

export const useScanEvents = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribeOpen = apiEventStream.onOpen(() => {
      queryClient.invalidateQueries({ queryKey: resourceKeys.all });
    });
    const unsubscribeUpdates = apiEventStream.subscribe(
      SCAN_UPDATED_EVENT,
      (data) => {
        const update = parseScanUpdatedEvent(data);
        if (update !== null) {
          applyScanUpdateToCache(queryClient, update);
        }
      },
    );

    return () => {
      unsubscribeOpen();
      unsubscribeUpdates();
    };
  }, [queryClient]);
};
