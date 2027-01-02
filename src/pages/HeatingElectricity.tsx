import { Button, Checkbox, FormControlLabel } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { HeatingElectricityChart } from "../components/common/charts/HeatingElectricityChart";
import { DataGridWrapper } from "../components/common/data-grid";
import { useGridView } from "../components/common/data-grid/GridViewToggle";
import { PageLayout } from "../components/common/layout";
import { useSession } from "../components/common/layout/Layout";
import { useActiveSystemFilter } from "../hooks/useChartSettings";
import { useModelFamily } from "../hooks/useModelFamily";
import { useSystemSelection } from "../hooks/useSystemSelection";
import { useSystemsWithLocation } from "../hooks/useSystemsWithLocation";
import { applyGridFilterModel } from "../lib/filterModelUtils";
import { createFilterValueResolver } from "../lib/filterValueResolver";
import { prepareHeatingElectricityDays } from "../lib/heatingElectricityComparison";
import { supabase } from "../lib/supabaseClient";
import { getBaseSystemColumns } from "../lib/tableHelpers";
import { OwnerMeasurements } from "./MyMeasurements";

const SYSTEM_FIELDS = new Set([
  "user_id",
  "name",
  "heated_area_m2",
  "heating_type",
  "building_type",
  "building_energy_standard",
]);

export default function HeatingElectricity() {
  const { mine, toggle } = useGridView();
  const { family } = useModelFamily();
  const { session } = useSession();
  const { t } = useTranslation();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [similarArea, setSimilarArea] = useState(true);
  const [filterModel, setFilterModel] = useActiveSystemFilter();
  const columns = useMemo(() => getBaseSystemColumns(t), [t]);

  const systems = useSystemsWithLocation();
  const ownSystem = session && systems.data?.find((system) => system.user_id === session.user.id);
  const selectedSystem =
    chosenId == null ? ownSystem : systems.data?.find((system) => system.heating_id === chosenId);
  const selectedId = selectedSystem?.heating_id;
  const area = selectedSystem?.heated_area_m2;
  const filterByArea = similarArea && area != null && area > 0;
  const minArea = filterByArea ? area * 0.75 : null;
  const maxArea = filterByArea ? area * 1.25 : null;
  const comparisonSystems = useMemo(() => {
    const rows = systems.data ?? [];
    if (minArea == null || maxArea == null) return rows;
    return rows.filter(
      ({ heated_area_m2: size }) => size != null && size >= minArea && size <= maxArea,
    );
  }, [systems.data, minArea, maxArea]);

  const today = new Date().toISOString().slice(0, 10);
  const peers = useMemo(
    () => applyGridFilterModel(comparisonSystems, filterModel, createFilterValueResolver(columns)),
    [comparisonSystems, filterModel, columns],
  );
  const { ids, enabled } = useSystemSelection(systems.data ? peers : undefined);
  const comparison = useQuery({
    queryKey: ["heating-electricity-bands", family, ids, selectedId, today],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("get_heating_electricity_bands", {
          p_model_family: family,
          p_system_ids: ids,
          p_excluded_system_id: selectedId ?? null,
        })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const selectedDays = useQuery({
    queryKey: ["heating-electricity-days", family, selectedId, today],
    staleTime: 5 * 60_000,
    enabled: !!selectedId,
    queryFn: async ({ signal }) => {
      if (!selectedId) throw new Error("No system selected");
      const start = new Date(today);
      start.setUTCDate(start.getUTCDate() - 365);
      const { data, error } = await supabase
        .from("daily_values_view")
        .select(
          "heating_id,date,outdoor_temperature_c,electrical_energy_heating_kwh,thermal_energy_heating_kwh,electrical_energy_kwh,az,az_heating",
        )
        .eq("model_family_id", family)
        .eq("heating_id", selectedId)
        .gte("date", start.toISOString().slice(0, 10))
        .lt("date", today)
        .order("date")
        .abortSignal(signal);
      if (error) throw error;
      return prepareHeatingElectricityDays(data ?? [], today);
    },
  });
  const bands = enabled ? (comparison.data ?? []) : [];
  const selected = selectedDays.data ?? [];
  const chartLoading = systems.isLoading || comparison.isLoading || selectedDays.isLoading;
  const error = systems.error ?? comparison.error ?? selectedDays.error;

  return (
    <PageLayout
      titleKey="heatingElectricity.title"
      infoKey="heatingElectricity.info"
      error={error}
      chartControls={
        area != null &&
        area > 0 && (
          <div className="filter-container">
            <FormControlLabel
              className="page-complete-data-checkbox"
              control={
                <Checkbox
                  checked={similarArea}
                  onChange={(event) => setSimilarArea(event.target.checked)}
                />
              }
              label={t("heatingElectricity.similarArea")}
            />
          </div>
        )
      }
      chart={
        <HeatingElectricityChart
          comparison={{ bands, selected }}
          isLoading={chartLoading && selected.length === 0}
          systemName={
            selectedSystem ? selectedSystem.name || t("systems.unnamedSystem") : undefined
          }
        />
      }
    >
      {!chartLoading && !error && selectedSystem && selected.length === 0 && (
        <p className="muted">{t("heatingElectricity.noSystemDays")}</p>
      )}
      {!chartLoading && !error && bands.length === 0 && selected.length > 0 && (
        <p className="muted">{t("heatingElectricity.insufficient")}</p>
      )}
      {!selectedId && <p className="muted">{t("heatingElectricity.selectSystem")}</p>}
      {selectedId && selectedId !== ownSystem?.heating_id && (
        <Button size="small" onClick={() => setChosenId(null)}>
          {t("heatingElectricity.clearSelection")}
        </Button>
      )}
      {mine ? (
        <OwnerMeasurements toolbarStart={toggle} />
      ) : (
        <DataGridWrapper
          toolbarStart={toggle}
          rows={comparisonSystems}
          searchLabel={t("heatingElectricity.searchSystem")}
          columns={columns}
          loading={systems.isLoading}
          getRowId={(row) => row.heating_id}
          activeFilterModel={filterModel}
          onFilterModelChange={setFilterModel}
          selectedRowId={selectedId}
          onSelectRow={(row) => setChosenId(row.heating_id)}
          columnVisibilityModel={Object.fromEntries(
            columns.map(({ field }) => [field, field !== "user_id" && SYSTEM_FIELDS.has(field)]),
          )}
        />
      )}
    </PageLayout>
  );
}
