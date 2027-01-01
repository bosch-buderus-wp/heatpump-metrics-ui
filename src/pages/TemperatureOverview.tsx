import { useMemo } from "react";
import { AzScatterChart, HeatingCurveChart } from "../components/common/charts";
import { DataGridWrapper } from "../components/common/data-grid";
import { PageLayout, useSession } from "../components/common/layout";
import { useSystemConsumptionRows } from "../hooks/useSystemConsumptionMode";
import { useSystemGrid } from "../hooks/useSystemGrid";
import { useTemperatureSample } from "../hooks/useTemperatureSample";
import { calculateAz } from "../lib/systemConsumption";
import { PeriodMeasurements } from "./PeriodMeasurements";

export function TemperatureOverview({ variant }: { variant: "heatingCurve" | "azTempEvaluation" }) {
  const { session } = useSession();
  const currentUserId = session?.user.id ?? null;
  const { systems, selected, close, activeSystems, gridProps } = useSystemGrid();
  const sample = useTemperatureSample(activeSystems, currentUserId);
  const rows = useSystemConsumptionRows(sample.data, "day");
  const points = useMemo(() => {
    const names = new Map(systems.data?.map((row) => [row.heating_id, row.name]));
    const ids = new Set(activeSystems?.map((row) => row.heating_id));
    return (rows ?? [])
      .filter((row) => ids.has(row.heating_id))
      .map((row) => ({
        heating_id: row.heating_id,
        user_id: row.user_id,
        name: names.get(row.heating_id),
        date: row.date,
        outdoor_temperature_c: row.outdoor_temperature_c,
        flow_temperature_c: row.flow_temperature_c,
        az: calculateAz(row.thermal_energy_kwh, row.electrical_energy_kwh),
        az_heating: calculateAz(row.thermal_energy_heating_kwh, row.electrical_energy_heating_kwh),
      }));
  }, [rows, systems.data, activeSystems]);
  const az = variant === "azTempEvaluation";
  return (
    <PageLayout
      titleKey={`${variant}.title`}
      infoKey={`${variant}.info`}
      error={systems.error ?? sample.error}
      isLoading={systems.isLoading || sample.isFetching}
      showSystemConsumptionToggle={az}
      chart={
        az ? (
          <AzScatterChart data={points} currentUserId={currentUserId} />
        ) : (
          <HeatingCurveChart data={points} currentUserId={currentUserId} />
        )
      }
    >
      <DataGridWrapper {...gridProps} rows={systems.data ?? []} loading={systems.isLoading} />
      {selected && <PeriodMeasurements system={selected} onClose={close} />}
    </PageLayout>
  );
}
