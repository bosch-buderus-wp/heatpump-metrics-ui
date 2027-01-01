import { useMemo } from "react";
import { useDebouncedValue } from "./useDebouncedValue";

export type SelectableRow = { heating_id?: string | null };

// Comparison groups are recreated on render. Only changes to the IDs reset
// the timer. Empty filters must clear the chart immediately.
export function useSystemSelection(rows?: readonly SelectableRow[]) {
  const selection = rows
    ?.map((row) => row.heating_id)
    .filter(Boolean)
    .join(",");
  const settled = useDebouncedValue(selection, 300) ?? selection;
  const key = selection && settled;
  const ids = useMemo(() => (key ? key.split(",") : []), [key]);
  return { ids, enabled: Boolean(selection && selection === settled) };
}
