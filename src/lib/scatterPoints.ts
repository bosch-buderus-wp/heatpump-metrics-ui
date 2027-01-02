import type { ScatterDataPoint } from "../components/common/charts/AzScatterChart";
import { filterRealisticDataForCharts } from "./dataQuality";

export type ScatterSelection = { mode: "outdoor" | "flow" | "delta"; heating: boolean };

export function scatterPoints<T extends ScatterDataPoint>(
  data: T[],
  { mode, heating }: ScatterSelection,
) {
  return filterRealisticDataForCharts(data).flatMap((row) => {
    const y = heating ? row.az_heating : row.az;
    const outdoor = row.outdoor_temperature_c;
    const flow = row.flow_temperature_c;
    const delta = flow != null && outdoor != null ? flow - outdoor : null;
    const x = mode === "delta" ? delta : mode === "flow" ? flow : outdoor;
    return y != null && y > 0 && x != null ? [{ ...row, delta, x, y }] : [];
  });
}
