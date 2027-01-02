import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { HeatingLoadChart } from "../components/common/charts/HeatingLoadChart";
import { DataGridWrapper } from "../components/common/data-grid";
import { useGridView } from "../components/common/data-grid/GridViewToggle";
import { PageLayout } from "../components/common/layout";
import { useSession } from "../components/common/layout/Layout";
import { useActiveSystemFilter } from "../hooks/useChartSettings";
import { useModelFamily } from "../hooks/useModelFamily";
import { useSystemsWithLocation } from "../hooks/useSystemsWithLocation";
import { supabase } from "../lib/supabaseClient";
import { getBaseSystemColumns } from "../lib/tableHelpers";
import { OwnerMeasurements } from "./MyMeasurements";

import "../styles/components/heating-load.css";

export default function HeatingLoad() {
  const { mine, toggle } = useGridView();
  const { family } = useModelFamily();
  const { session } = useSession();
  const { t } = useTranslation();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [filterModel, setFilterModel] = useActiveSystemFilter();
  const columns = useMemo(() => getBaseSystemColumns(t), [t]);
  const systems = useSystemsWithLocation();
  const selectedSystem =
    (systems.data ?? []).find((row) => row.heating_id === chosenId) ??
    (chosenId == null && session?.user?.id
      ? (systems.data ?? []).find((row) => row.user_id === session.user.id)
      : undefined);
  const systemId = selectedSystem?.heating_id;
  const analysis = useQuery({
    queryKey: ["heating-load", family, systemId],
    staleTime: 5 * 60_000,
    enabled: !!systemId,
    queryFn: async ({ signal }) => {
      if (!systemId) throw new Error("No heating system selected");
      const { data, error } = await supabase
        .rpc("calculate_heating_load", { p_model_family: family, p_system_id: systemId })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });

  return (
    <PageLayout
      className="heating-load-page"
      titleKey="heatingLoad.title"
      infoKey="heatingLoad.info"
      error={systems.error ?? analysis.error}
      isLoading={systems.isLoading}
      chart={
        selectedSystem ? (
          <HeatingLoadChart
            analysis={analysis.data}
            systemName={selectedSystem.name || t("systems.unnamedSystem")}
            designTemperature={selectedSystem.design_outdoor_temp_c}
            declaredLoad={selectedSystem.heating_load_kw}
            isLoading={analysis.isLoading}
          />
        ) : (
          <div className="chart-no-data-card card">
            <p className="muted">{t("heatingLoad.selectSystem")}</p>
          </div>
        )
      }
    >
      <p className="muted">{t("heatingLoad.selectSystem")}</p>
      {mine ? (
        <OwnerMeasurements toolbarStart={toggle} />
      ) : (
        <DataGridWrapper
          toolbarStart={toggle}
          rows={systems.data ?? []}
          columns={columns}
          loading={systems.isLoading}
          getRowId={(row) => row.heating_id}
          activeFilterModel={filterModel}
          onFilterModelChange={setFilterModel}
          selectedRowId={selectedSystem?.heating_id}
          onSelectRow={(row) => setChosenId(row.heating_id)}
          columnVisibilityModel={{
            user_id: false,
            sw_idu: false,
            sw_odu: false,
            building_construction_year: false,
            building_type: false,
            building_energy_standard: false,
            used_for_heating: false,
            used_for_dhw: false,
            used_for_cooling: false,
          }}
        />
      )}
    </PageLayout>
  );
}
