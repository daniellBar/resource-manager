import clsx from "clsx";
import { Button } from "@/shared/ui/Button/Button";
import { ScanIcon } from "@/shared/ui/icons/ScanIcon";
import { RESOURCE_TEXTS } from "../../../texts";

interface SelectionToolbarProps {
  selectedCount: number;
  scannableCount: number;
  canStartScan: boolean;
  isStartingScan: boolean;
  onStartScan: () => void;
  onClear: () => void;
}

export const SelectionToolbar = ({
  selectedCount,
  scannableCount,
  canStartScan,
  isStartingScan,
  onStartScan,
  onClear,
}: SelectionToolbarProps) => {
  return (
    <div
      className={clsx(
        "flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2 transition-colors",
        selectedCount > 0 && "bg-ui-accent/10",
      )}
    >
      <p
        className={clsx(
          "text-sm",
          selectedCount > 0 ? "font-medium text-ui-text" : "text-ui-muted",
        )}
      >
        {RESOURCE_TEXTS.SELECTED_COUNT(selectedCount)}
      </p>

      <div className="flex items-center gap-2">
        <Button
          buttonType="ghost"
          size="sm"
          disabled={selectedCount === 0}
          onClick={onClear}
        >
          {RESOURCE_TEXTS.CLEAR_SELECTION}
        </Button>

        <Button
          buttonType="primary"
          size="sm"
          icon={<ScanIcon />}
          loading={isStartingScan}
          disabled={!canStartScan}
          onClick={onStartScan}
        >
          {scannableCount > 0
            ? RESOURCE_TEXTS.START_SCAN_COUNT(scannableCount)
            : RESOURCE_TEXTS.START_SCAN}
        </Button>
      </div>
    </div>
  );
};
