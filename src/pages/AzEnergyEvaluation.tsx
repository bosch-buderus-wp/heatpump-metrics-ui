import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  AzYearlyEnergyScatterChart,
  type YearlyEnergyScatterDataPoint,
} from "../components/common/charts";
import { DataGridWrapper } from "../components/common/data-grid";
import { useGridView } from "../components/common/data-grid/GridViewToggle";
import { PageLayout, useSession } from "../components/common/layout";
import { useComparisonSelection } from "../hooks/useComparisonSelection";
import { useSystemConsumptionMode } from "../hooks/useSystemConsumptionMode";
import { supabase } from "../lib/supabaseClient";
import { OwnerMeasurements } from "./MyMeasurements";

type AnnualPoint = Pick<YearlyEnergyScatterDataPoint, "x" | "y" | "coverage" | "monthCount"> & {
  heating_id: string;
  year: number;
};
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export default function AzEnergyEvaluation() {
  const { mine, toggle } = useGridView();
  const { session } = useSession();
  const { systems, gridProps, ids, family, enabled } = useComparisonSelection();
  const { excludeSystemConsumption } = useSystemConsumptionMode();
  const now = new Date();
  const points = useQuery({
    queryKey: [
      "monthly_all_for_az_energy",
      family,
      ids,
      zone,
      now.getFullYear(),
      now.getMonth(),
      excludeSystemConsumption,
    ],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("get_yearly_energy_points", {
          p_model_family: family,
          p_system_ids: ids,
          p_viewer_timezone: zone,
          p_exclude_system_consumption: excludeSystemConsumption,
        })
        .abortSignal(signal);
      if (error) throw error;
      return data as AnnualPoint[];
    },
  });
  const scatterData = useMemo(() => {
    const byId = new Map(systems.data?.map((row) => [row.heating_id, row]));
    return (points.data ?? []).map((point) => {
      const system = byId.get(point.heating_id);
      return {
        ...point,
        name: system?.name,
        user_id: system?.user_id,
        extrapolated: point.coverage < 0.999,
      };
    });
  }, [points.data, systems.data]);
  return (
    <PageLayout
      titleKey="azEnergyEvaluation.title"
      infoKey="azEnergyEvaluation.info"
      error={systems.error ?? points.error}
      isLoading={systems.isLoading || points.isFetching}
      showSystemConsumptionToggle
      chart={<AzYearlyEnergyScatterChart data={scatterData} currentUserId={session?.user.id} />}
    >
      {mine ? (
        <OwnerMeasurements toolbarStart={toggle} initialKind="yearly" />
      ) : (
        <DataGridWrapper
          toolbarStart={toggle}
          {...gridProps}
          rows={systems.data ?? []}
          loading={systems.isLoading}
        />
      )}
    </PageLayout>
  );
}
