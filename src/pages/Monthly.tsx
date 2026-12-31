// No longer need icon imports - using toggle components
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AzBarChart, type ChartDataRow, HistogramChart } from "../components/common/charts";
import { DataGridWrapper } from "../components/common/data-grid";
import { ChartUtilityFrame, PageLayout } from "../components/common/layout";
import { MonthYearPicker } from "../components/form";
import { MetricModeToggle, ViewModeToggle } from "../components/ui";
import { useComparisonMode } from "../hooks/useComparisonMode";
import { useModelFamily } from "../hooks/useModelFamily";
import { useSystemConsumptionRows } from "../hooks/useSystemConsumptionMode";
import {
  excludeSystemsWithHighDailyConsumption,
  hasHighDailyConsumption,
} from "../lib/dataQuality";
import { formatDate } from "../lib/dateFormatting";
import { createFilterValueResolver } from "../lib/filterValueResolver";
import { supabase } from "../lib/supabaseClient";
import { commonHiddenColumns, getTimeSeriesColumns } from "../lib/tableHelpers";
import type { Database } from "../types/database.types";

type DailyValue = Database["public"]["Views"]["daily_values_view"]["Row"];
type ViewMode = "timeSeries" | "distribution";
type MetricMode = "cop" | "energy";

export default function Monthly() {
  const { family } = useModelFamily();
  const { t, i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage || i18n?.language || "de";
  const defaultMonth = Number(dayjs().format("M"));
  const defaultYear = Number(dayjs().format("YYYY"));
  const [month, setMonth] = useState(defaultMonth);
  const [year, setYear] = useState(defaultYear);
  const [filteredData, setFilteredData] = useState<DailyValue[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("timeSeries");
  const [metricMode, setMetricMode] = useState<MetricMode>("cop");

  // Wrap setFilteredData in useCallback to prevent infinite loops in DataGridWrapper
  const handleFilterChange = useCallback((data: DailyValue[]) => {
    setFilteredData(data);
  }, []);

  // Define columns for Monthly page
  const columns = useMemo(() => getTimeSeriesColumns(t, "date", locale), [t, locale]);
  const filterValueResolver = useMemo(
    () => createFilterValueResolver<DailyValue>(columns),
    [columns],
  );

  const { data, isLoading, error } = useQuery<DailyValue[]>({
    queryKey: ["daily", month, year, family],
    queryFn: async () => {
      const start = dayjs(`${year}-${month}-01`).startOf("month").format("YYYY-MM-DD");
      const end = dayjs(`${year}-${month}-01`).endOf("month").format("YYYY-MM-DD");

      const { data, error } = await supabase
        .from("daily_values_view")
        .select("*")
        .eq("model_family_id", family)
        .gte("date", start)
        .lte("date", end)
        .order("date", { ascending: false });

      if (error) throw error;

      // outdoor_temperature_c is already corrected in the view
      return data as DailyValue[];
    },
  });
  const qualityData = useMemo(
    () =>
      data?.map((row) => ({
        ...row,
        qualityPeriod: "day" as const,
        highDailyConsumption: hasHighDailyConsumption(row),
      })),
    [data],
  );
  const displayData = useSystemConsumptionRows(qualityData, "day");

  const handleMonthYearChange = useCallback((val: { month: number; year: number }) => {
    setMonth(val.month);
    setYear(val.year);
  }, []);

  // Comparison mode hook - handles all filter logic
  const { comparisonMode, comparisonGroupsForChart, filterGroup2, dataGridComparisonProps } =
    useComparisonMode(displayData, filterValueResolver);

  // Get the data to use for histogram (filtered if available)
  const histogramDataSource = useMemo(() => {
    return excludeSystemsWithHighDailyConsumption(filteredData, displayData ?? []) as Array<{
      heating_id: string;
      thermal_energy_kwh?: number | null;
      electrical_energy_kwh?: number | null;
      thermal_energy_heating_kwh?: number | null;
      electrical_energy_heating_kwh?: number | null;
    }>;
  }, [filteredData, displayData]);

  return (
    <PageLayout
      titleKey="monthly.title"
      infoKey="monthly.info"
      error={error}
      isLoading={isLoading}
      showSystemConsumptionToggle
      chartControls={
        <div className="filter-container">
          <MonthYearPicker month={month} year={year} onChange={handleMonthYearChange} />
          <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
          <MetricModeToggle metricMode={metricMode} onChange={setMetricMode} />
        </div>
      }
      chart={
        viewMode === "timeSeries" ? (
          <ChartUtilityFrame>
            <AzBarChart
              data={comparisonMode ? [] : (filteredData as ChartDataRow[])}
              comparisonGroups={comparisonGroupsForChart}
              indexField="date"
              indexLabel="common.date"
              indexFormatter={(date) => formatDate(date, locale, { day: "2-digit" })}
              aggregateData={true}
              metricMode={metricMode}
            />
          </ChartUtilityFrame>
        ) : (
          <HistogramChart
            data={histogramDataSource}
            metricMode={metricMode}
            statsTitle={
              metricMode === "energy" ? t("charts.monthlyEnergyStats") : t("charts.monthlyCopStats")
            }
            binSize={0.5}
          />
        )
      }
    >
      <DataGridWrapper
        rows={displayData || []}
        columns={columns}
        loading={isLoading}
        getRowId={(row) => `${row.heating_id}-${row.date}`}
        columnVisibilityModel={commonHiddenColumns}
        onFilterChange={handleFilterChange}
        {...dataGridComparisonProps}
        comparisonFilterModel={filterGroup2}
      />
    </PageLayout>
  );
}
