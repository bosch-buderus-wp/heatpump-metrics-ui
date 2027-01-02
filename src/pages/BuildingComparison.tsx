import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CategoryBarChart, HeatingSeasonChart } from "../components/common/charts";
import { DataGridWrapper } from "../components/common/data-grid";
import { useGridView } from "../components/common/data-grid/GridViewToggle";
import { ChartFullscreenPanel, ChartUtilityFrame, PageLayout } from "../components/common/layout";
import { MonthYearPicker } from "../components/form";
import { useComparisonSelection } from "../hooks/useComparisonSelection";
import { buildingBars, createHeatingSeasonWeekData } from "../lib/buildingEnergyComparison";
import { formatDate } from "../lib/dateFormatting";
import { supabase } from "../lib/supabaseClient";
import { OwnerMeasurements } from "./MyMeasurements";

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export default function BuildingComparison() {
  const { mine, toggle } = useGridView();
  const { systems, gridProps, ids, family, enabled } = useComparisonSelection();
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState(0);
  const [year, setYear] = useState(dayjs().year());
  const now = dayjs();
  const comparison = useQuery({
    queryKey: ["building-comparison", family, ids, year, zone, now.format("YYYY-MM")],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("get_building_comparison", {
          p_model_family: family,
          p_system_ids: ids,
          p_year: year,
          p_viewer_timezone: zone,
        })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const season = useQuery({
    queryKey: ["building-comparison-heating-season", family, ids, year],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("get_heating_season_weeks", {
          p_model_family: family,
          p_system_ids: ids,
          p_year: year,
        })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const chartData = useMemo(
    () => buildingBars(comparison.data, month, t),
    [comparison.data, month, t],
  );
  const flowTemperatureData = useMemo(
    () => buildingBars(comparison.data, null, t),
    [comparison.data, t],
  );
  const heatingSeasonData = useMemo(
    () => createHeatingSeasonWeekData(season.data, year, t),
    [season.data, year, t],
  );
  const heatingDemandPeriod = useMemo(() => {
    const now = new Date();
    const locale = i18n.resolvedLanguage || i18n.language;

    if (month !== 0) {
      return t("buildingComparison.heatingDemandPeriodMonth", {
        month: formatDate(new Date(year, month - 1, 1), locale, { month: "long" }),
        year,
      });
    }

    const lastCompletedMonth = year === now.getFullYear() ? now.getMonth() - 1 : 11;
    if (lastCompletedMonth < 0) return t("buildingComparison.heatingDemandPeriodNone", { year });

    return t("buildingComparison.heatingDemandPeriodAll", {
      month: formatDate(new Date(year, lastCompletedMonth, 1), locale, { month: "long" }),
      year,
    });
  }, [i18n.language, i18n.resolvedLanguage, month, t, year]);

  const timePicker = (
    <div className="filter-container">
      <MonthYearPicker
        month={month}
        year={year}
        onChange={({ month: selectedMonth, year: selectedYear }) => {
          setMonth(selectedMonth);
          setYear(selectedYear);
        }}
        allMonthsLabel={t("common.all")}
      />
    </div>
  );

  return (
    <PageLayout
      titleKey="buildingComparison.title"
      infoKey="buildingComparison.info"
      infoAfterChartControls
      error={systems.error ?? comparison.error ?? season.error}
      chartControls={timePicker}
      chart={
        <ChartUtilityFrame
          isLoading={systems.isLoading || comparison.isFetching}
          utility={<span>{heatingDemandPeriod}</span>}
        >
          <CategoryBarChart
            data={chartData}
            valueLabel={t("buildingComparison.heatingDemandPerArea")}
            valueUnit="kWh/m²"
            axisLabel={t("buildingComparison.heatingDemandPerAreaAxis")}
          />
        </ChartUtilityFrame>
      }
    >
      <section className="building-comparison-section">
        <p className="muted">{t("buildingComparison.flowTemperatureInfo")}</p>
        <ChartFullscreenPanel title={t("buildingComparison.flowTemperatureTitle")}>
          <ChartUtilityFrame
            isLoading={systems.isLoading || comparison.isFetching}
            utility={<span>{t("buildingComparison.flowTemperaturePeriod", { year })}</span>}
          >
            <CategoryBarChart
              data={flowTemperatureData}
              valueLabel={t("buildingComparison.flowTemperature")}
              valueUnit="°C"
            />
          </ChartUtilityFrame>
        </ChartFullscreenPanel>
      </section>
      <section className="building-comparison-section">
        <p className="muted">{t("buildingComparison.heatingSeasonInfo")}</p>
        <ChartFullscreenPanel title={t("buildingComparison.heatingSeasonTitle")}>
          <ChartUtilityFrame
            isLoading={systems.isLoading || season.isFetching}
            utility={<span>{t("buildingComparison.heatingSeasonPeriod", { year })}</span>}
          >
            <HeatingSeasonChart data={heatingSeasonData} />
          </ChartUtilityFrame>
        </ChartFullscreenPanel>
      </section>
      {mine ? (
        <OwnerMeasurements
          toolbarStart={toggle}
          period={month ? { kind: "monthly", year, month } : { kind: "yearly", year }}
        />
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
