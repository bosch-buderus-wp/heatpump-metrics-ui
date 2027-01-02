import type { GridFilterModel } from "@mui/x-data-grid";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AzScatterChart, HeatingCurveChart } from "../components/common/charts";
import { DataGridWrapper } from "../components/common/data-grid";
import { GridViewToggle } from "../components/common/data-grid/GridViewToggle";
import { PageLayout, useSession } from "../components/common/layout";
import { useSystemConsumptionRows } from "../hooks/useSystemConsumptionMode";
import { useSystemGrid } from "../hooks/useSystemGrid";
import { useTemperatureSample } from "../hooks/useTemperatureSample";
import { type ScatterSelection, scatterPoints } from "../lib/scatterPoints";
import { calculateAz } from "../lib/systemConsumption";
import { getAllDataGridColumns } from "../lib/tableHelpers";
import { PeriodMeasurements } from "./PeriodMeasurements";

export function TemperatureOverview({ variant }: { variant: "heatingCurve" | "azTempEvaluation" }) {
  const { t, i18n } = useTranslation();
  const [gridView, setGridView] = useState<"systems" | "measurements">("systems");
  const [selection, setSelection] = useState<ScatterSelection>({ mode: "outdoor", heating: true });
  const [filter, setFilter] = useState<GridFilterModel>({ items: [] });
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
  const measurements = az && gridView === "measurements";
  const visible = useMemo(
    () => (measurements ? scatterPoints(points, selection) : []),
    [measurements, points, selection],
  );
  const columns = useMemo(() => {
    const c = getAllDataGridColumns(t, i18n?.resolvedLanguage);
    return [
      c.name,
      c.date,
      c.azHeating,
      c.az,
      c.outdoorTemperature,
      c.flowTemperature,
      {
        ...c.flowTemperature,
        field: "delta",
        headerName: t("charts.temperatureDelta"),
        description: t("charts.temperatureDelta"),
        width: 240,
        valueFormatter: (value: number | null) => (value == null ? "-" : `${value.toFixed(1)} K`),
      },
    ];
  }, [t, i18n]);
  const toggle = az && <GridViewToggle gridView={gridView} onChange={setGridView} />;
  return (
    <PageLayout
      titleKey={`${variant}.title`}
      infoKey={`${variant}.info`}
      error={systems.error ?? sample.error}
      isLoading={systems.isLoading || sample.isFetching}
      showSystemConsumptionToggle={az}
      chart={
        az ? (
          <AzScatterChart
            onSelectionChange={setSelection}
            data={points}
            currentUserId={currentUserId}
          />
        ) : (
          <HeatingCurveChart data={points} currentUserId={currentUserId} />
        )
      }
    >
      {measurements ? (
        <DataGridWrapper
          key="measurements"
          toolbarStart={toggle}
          rows={visible}
          columns={columns}
          getRowId={(row) => `${row.heating_id}-${row.date}-${row.user_id}`}
          loading={sample.isFetching}
          activeFilterModel={filter}
          onFilterModelChange={setFilter}
        />
      ) : (
        <DataGridWrapper
          key="systems"
          toolbarStart={toggle}
          {...gridProps}
          rows={systems.data ?? []}
          loading={systems.isLoading}
        />
      )}
      {selected && <PeriodMeasurements system={selected} onClose={close} />}
    </PageLayout>
  );
}
