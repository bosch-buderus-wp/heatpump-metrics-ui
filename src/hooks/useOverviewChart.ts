import { useQuery } from "@tanstack/react-query";
import type { ChartDataRow } from "../components/common/charts";
import { supabase } from "../lib/supabaseClient";
import { useModelFamily } from "./useModelFamily";
import { useSystemConsumptionMode } from "./useSystemConsumptionMode";
import type { useSystemGrid } from "./useSystemGrid";
import { useSystemSelection } from "./useSystemSelection";
import type { SystemRow } from "./useSystemsWithLocation";

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export type Period =
  | { kind: "daily"; day: string }
  | { kind: "monthly"; year: number; month: number }
  | { kind: "yearly"; year: number };

function usePeriodGroup(
  period: Period,
  distribution: boolean,
  systems?: ChartDataRow[],
  completeOnly = false,
) {
  const { family } = useModelFamily();
  const { excludeSystemConsumption } = useSystemConsumptionMode();
  const { ids, enabled } = useSystemSelection(systems);
  const ready = period.kind !== "daily" || Boolean(period.day);
  return useQuery<ChartDataRow[]>({
    queryKey: [
      period.kind,
      family,
      { period, zone, distribution, excludeSystemConsumption, ids, completeOnly },
    ],
    enabled: ready && enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const args = {
        p_viewer_timezone: zone,
        p_model_family: family,
        p_system_ids: ids,
        p_distribution: distribution,
        p_exclude_system_consumption: excludeSystemConsumption,
      };
      const request =
        period.kind === "daily"
          ? supabase.rpc("get_daily_chart", { ...args, p_day: period.day })
          : supabase.rpc("get_period_chart", {
              ...args,
              p_year: period.year,
              p_month: period.kind === "monthly" ? period.month : null,
              p_complete_only: completeOnly,
            });
      const { data, error } = await request.abortSignal(signal);
      if (error) throw error;
      return data as ChartDataRow[];
    },
  });
}

export function useOverviewChart(
  period: Period,
  distribution: boolean,
  completeOnly: boolean,
  filters: ReturnType<typeof useSystemGrid>["comparison"],
  systems?: SystemRow[],
) {
  const {
    comparisonGroupsForChart: groups,
    filteredDataForChart,
    dataGridComparisonProps,
  } = filters;

  const active = dataGridComparisonProps.activeGroup - 1;
  const first = usePeriodGroup(
    period,
    distribution,
    groups?.[distribution ? active : 0]?.data ?? filteredDataForChart,
    completeOnly,
  );
  const second = usePeriodGroup(period, false, distribution ? undefined : groups?.[1]?.data);
  const comparison = groups?.map((group, index) => ({
    ...group,
    data: (index === 0 ? first : second).data ?? [],
  }));
  const histogramDataSource = (first.data ?? []).filter(
    (row): row is typeof row & { heating_id: string } => typeof row.heating_id === "string",
  );
  const completeIds = completeOnly
    ? new Set(histogramDataSource.map((row) => row.heating_id))
    : null;

  return {
    series: first.data ?? [],
    comparison,
    histogramDataSource,
    rows: completeIds
      ? (systems?.filter((row) => row.heating_id && completeIds.has(row.heating_id)) ?? [])
      : (systems ?? []),
    error: first.error ?? (distribution ? null : second.error),
    loading: first.isFetching || second.isFetching,
    gridLoading: completeOnly && first.isLoading,
  };
}
