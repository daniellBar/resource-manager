import { InitiateScansResponse } from "@/entities/scan/api/types";
import { ScanSkipReason } from "@/entities/scan/model/types";
import { getErrorMessage } from "@/shared/utils/getErrorMessage";
import { ToastInput } from "@/shared/ui/Toast/Toast";
import { SCAN_NOTIFICATION_TEXTS } from "../../texts";

const describeSkipReasons = (skipped: InitiateScansResponse["skipped"]) => {
  const counts = new Map<ScanSkipReason, number>();
  skipped.forEach(({ reason }) => {
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  });

  const alreadyActive = counts.get("SCAN_ALREADY_ACTIVE") ?? 0;
  const notFound = counts.get("RESOURCE_NOT_FOUND") ?? 0;

  const parts: string[] = [];
  if (alreadyActive > 0) {
    parts.push(
      SCAN_NOTIFICATION_TEXTS.SKIP_REASON_ALREADY_ACTIVE(alreadyActive),
    );
  }
  if (notFound > 0) {
    parts.push(SCAN_NOTIFICATION_TEXTS.SKIP_REASON_NOT_FOUND(notFound));
  }

  return parts.join(", ");
};

export const getScanInitiationNotification = ({
  accepted,
  skipped,
}: InitiateScansResponse): ToastInput => {
  if (accepted.length === 0) {
    return {
      variant: "warning",
      title: SCAN_NOTIFICATION_TEXTS.NOT_QUEUED_TITLE,
      message:
        skipped.length === 0
          ? SCAN_NOTIFICATION_TEXTS.NOT_QUEUED_EMPTY_MESSAGE
          : SCAN_NOTIFICATION_TEXTS.NOT_QUEUED_MESSAGE(
              skipped.length,
              describeSkipReasons(skipped),
            ),
    };
  }

  if (skipped.length === 0) {
    return {
      variant: "success",
      title: SCAN_NOTIFICATION_TEXTS.QUEUED_TITLE,
      message: `${SCAN_NOTIFICATION_TEXTS.QUEUED_MESSAGE(accepted.length)} ${SCAN_NOTIFICATION_TEXTS.BACKGROUND_NOTE}`,
    };
  }

  return {
    variant: "warning",
    title: SCAN_NOTIFICATION_TEXTS.PARTIALLY_QUEUED_TITLE,
    message: `${SCAN_NOTIFICATION_TEXTS.PARTIALLY_QUEUED_MESSAGE(
      accepted.length,
      skipped.length,
      describeSkipReasons(skipped),
    )} ${SCAN_NOTIFICATION_TEXTS.BACKGROUND_NOTE}`,
  };
};

export const getScanFailureNotification = (error: unknown): ToastInput => ({
  variant: "error",
  title: SCAN_NOTIFICATION_TEXTS.FAILED_TITLE,
  message: getErrorMessage(error, SCAN_NOTIFICATION_TEXTS.FAILED_FALLBACK),
});
