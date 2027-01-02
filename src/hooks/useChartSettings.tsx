import type { GridFilterModel } from "@mui/x-data-grid";
import { createContext, type ReactNode, useContext, useState } from "react";

function useFilterState() {
  const group1 = useState<GridFilterModel>({ items: [] });
  const group2 = useState<GridFilterModel>({ items: [] });
  const active = useState<1 | 2>(1);
  return { group1, group2, active };
}

function useSeriesState() {
  return useState<"total" | "heating">("heating");
}

const FilterContext = createContext<ReturnType<typeof useFilterState> | null>(null);
const SeriesContext = createContext<ReturnType<typeof useSeriesState> | null>(null);

export function ChartSettingsProvider({ children }: { children: ReactNode }) {
  const filters = useFilterState();
  const series = useSeriesState();
  return (
    <FilterContext.Provider value={filters}>
      <SeriesContext.Provider value={series}>{children}</SeriesContext.Provider>
    </FilterContext.Provider>
  );
}

// Standalone charts and grids keep their own selection outside the app layout.
export function useChartFilters() {
  const shared = useContext(FilterContext);
  const local = useFilterState();
  return shared ?? local;
}

export function useActiveSystemFilter() {
  const { active, group1, group2 } = useChartFilters();
  return active[0] === 1 ? group1 : group2;
}

export function useChartSeries() {
  const shared = useContext(SeriesContext);
  const local = useSeriesState();
  return shared ?? local;
}
