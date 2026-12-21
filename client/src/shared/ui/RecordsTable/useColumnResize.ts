import { MouseEvent, useEffect, useRef, useState } from "react";
import { ColumnState } from "./RecordsTable.types";

export const MIN_COLUMN_WIDTH = 100;

interface ResizeStart {
  column: string;
  start: number;
  width: number;
}

export const useColumnResize = (
  state: ColumnState,
  onColumnChange: (newState: ColumnState) => void,
) => {
  const [isResizing, setIsResizing] = useState(false);
  const resizeStart = useRef<ResizeStart>();

  const latest = useRef({ state, onColumnChange });
  useEffect(() => {
    latest.current = { state, onColumnChange };
  });

  useEffect(() => {
    if (!isResizing) {
      return;
    }

    const handleResize = (event: globalThis.MouseEvent) => {
      const start = resizeStart.current;
      if (!start) {
        return;
      }

      const { state, onColumnChange } = latest.current;
      onColumnChange({
        ...state,
        [start.column]: {
          ...state[start.column],
          width: Math.max(
            start.width + (event.clientX - start.start),
            MIN_COLUMN_WIDTH,
          ),
        },
      });
    };

    const handleStopResize = () => {
      resizeStart.current = undefined;
      setIsResizing(false);
    };

    document.addEventListener("mousemove", handleResize);
    document.addEventListener("mouseup", handleStopResize);

    return () => {
      document.removeEventListener("mousemove", handleResize);
      document.removeEventListener("mouseup", handleStopResize);
    };
  }, [isResizing]);

  const startResize = (event: MouseEvent, column: string, width: number) => {
    event.stopPropagation();
    event.preventDefault();
    resizeStart.current = { column, start: event.clientX, width };
    setIsResizing(true);
  };

  return { startResize };
};
