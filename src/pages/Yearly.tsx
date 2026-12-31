import { Checkbox, FormControlLabel } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AzBarChart, type ChartDataRow, HistogramChart } from "../components/common/charts";
import { DataGridWrapper } from "../components/common/data-grid";
import { ChartUtilityFrame, PageLayout } from "../components/common/layout";
import { MetricModeToggle, ViewModeToggle } from "../components/ui";
import { useComparisonMode } from "../hooks/useComparisonMode";
import { useModelFamily } from "../hooks/useModelFamily";
import { useSystemConsumptionRows } from "../hooks/useSystemConsumptionMode";
import { filterRealisticDataForCharts } from "../lib/dataQuality";
import { createFilterValueResolver } from "../lib/filterValueResolver";
import { supabase } from "../lib/supabaseClient";
import { commonHiddenColumns, getTimeSeriesColumns } from "../lib/tableHelpers";
import type { Database } from "../types/database.types";

type MonthlyValueViewRow = Database["public"]["Views"]["monthly_values_view"]["Row"];
type ViewMode = "timeSeries" | "distribution";
type MetricMode = "cop" | "energy";

export default function Yearly() {
  const { family } = useModelFamily();
  const { t } = useTranslation();
  const defaultYear = Number(dayjs().subtract(1, "month").format("YYYY"));
  const [year, setYear] = useState(defaultYear);
  const [filteredData, setFilteredData] = useState<MonthlyValueViewRow[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("timeSeries");
  const [metricMode, setMetricMode] = useState<MetricMode>("cop");
  const [completeDataOnly, setCompleteDataOnly] = useState(false);

  const handleViewModeChange = useCallback(
    (nextMode: ViewMode) => {
      if (nextMode === viewMode) return;
      setViewMode(nextMode);
      // Annual distributions need comparable month coverage; time series do not.
      setCompleteDataOnly(nextMode === "distribution");
    },
    [viewMode],
  );

  // Wrap setFilteredData in useCallback to prevent infinite loops in DataGridWrapper
  const handleFilterChange = useCallback((data: MonthlyValueViewRow[]) => {
    setFilteredData(data);
  }, []);

  // Define columns for Yearly page
  const columns = useMemo(() => getTimeSeriesColumns(t, "month"), [t]);
  const filterValueResolver = useMemo(
    () => createFilterValueResolver<MonthlyValueViewRow>(columns),
    [columns],
  );

  const { data, isLoading, error } = useQuery<MonthlyValueViewRow[]>({
    queryKey: ["yearly", year, family],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("monthly_values_view")
        .select("*")
        .eq("model_family_id", family)
        .eq("year", year);

      if (error) throw error;
      return data as MonthlyValueViewRow[];
    },
  });
  const displayData = useSystemConsumptionRows(data, "month");

  const years = useMemo(() => {
    const y = [];
    for (let yy = 2025; yy <= 2050; yy++) y.push(yy);
    return y;
  }, []);

  // Determine expected months based on selected year
  const expectedMonths = useMemo(() => {
    const currentYear = dayjs().year();
    const currentMonth = dayjs().month() + 1; // 1-12

    if (year < currentYear) {
      // Past year: expect all 12 months
      return 12;
    }
    if (year === currentYear) {
      // Current year: expect Jan to current month
      return currentMonth;
    }
    // Future year: expect 0 months
    return 0;
  }, [year]);

  // Filter data to only include systems with complete data
  const completeDataFilteredData = useMemo(() => {
    if (!displayData) return displayData;
    if (viewMode !== "distribution" || !completeDataOnly) return displayData;

    // Count only months that will also be included in chart calculations.
    const systemMonthCounts = new Map<string, Set<number>>();

    for (const row of filterRealisticDataForCharts(displayData)) {
      const heatingId = row.heating_id;
      const month = row.month;

      if (!heatingId || !month) continue;

      if (!systemMonthCounts.has(heatingId)) {
        systemMonthCounts.set(heatingId, new Set());
      }
      systemMonthCounts.get(heatingId)?.add(Number(month));
    }

    // Filter to only include systems with expected number of months
    const completeSystemIds = new Set<string>();
    systemMonthCounts.forEach((months, heatingId) => {
      if (months.size >= expectedMonths) {
        completeSystemIds.add(heatingId);
      }
    });

    const filtered = displayData.filter(
      (row) => row.heating_id && completeSystemIds.has(row.heating_id),
    );

    // Return original data if filter didn't remove anything to maintain reference stability
    return filtered.length === displayData.length ? displayData : filtered;
  }, [displayData, viewMode, completeDataOnly, expectedMonths]);

  // Memoize filter section to prevent unnecessary re-renders
  const filterSection = useMemo(
    () => (
      <div className="filter-container">
        <div className="flex-center-gap-sm page-year-filter-group">
          <select
            id="yearly-year-select"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="form-select page-filter-select-year"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          {viewMode === "distribution" && (
            <FormControlLabel
              className="page-complete-data-checkbox"
              control={
                <Checkbox
                  checked={completeDataOnly}
                  onChange={(e) => setCompleteDataOnly(e.target.checked)}
                />
              }
              label={t("charts.completeDataOnly")}
            />
          )}
        </div>
        <ViewModeToggle viewMode={viewMode} onChange={handleViewModeChange} />
        <MetricModeToggle metricMode={metricMode} onChange={setMetricMode} />
      </div>
    ),
    [year, years, viewMode, metricMode, completeDataOnly, handleViewModeChange, t],
  );

  // Comparison mode hook - handles all filter logic
  const { comparisonMode, comparisonGroupsForChart, filterGroup2, dataGridComparisonProps } =
    useComparisonMode(completeDataFilteredData, filterValueResolver);

  // Get the data to use for histogram (filtered if available)
  const histogramDataSource = useMemo(() => {
    return filteredData as Array<{
      heating_id: string;
      thermal_energy_kwh?: number | null;
      electrical_energy_kwh?: number | null;
      thermal_energy_heating_kwh?: number | null;
      electrical_energy_heating_kwh?: number | null;
    }>;
  }, [filteredData]);

  return (
    <PageLayout
      titleKey="yearly.title"
      infoKey="yearly.info"
      error={error}
      isLoading={isLoading}
      showSystemConsumptionToggle
      chartControls={filterSection}
      chart={
        viewMode === "timeSeries" ? (
          <ChartUtilityFrame>
            <AzBarChart
              data={comparisonMode ? [] : (filteredData as ChartDataRow[])}
              comparisonGroups={comparisonGroupsForChart}
              indexField="month"
              indexLabel="common.month"
              indexValues={["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]}
              aggregateData={true}
              metricMode={metricMode}
            />
          </ChartUtilityFrame>
        ) : (
          <HistogramChart
            data={histogramDataSource}
            metricMode={metricMode}
            statsTitle={
              metricMode === "energy" ? t("charts.yearlyEnergyStats") : t("charts.yearlyCopStats")
            }
            binSize={0.5}
          />
        )
      }
    >
      <DataGridWrapper
        rows={completeDataFilteredData || []}
        columns={columns}
        loading={isLoading}
        getRowId={(row) =>
          typeof row.id === "string" || typeof row.id === "number"
            ? row.id
            : `${row.heating_id}-${row.month}-${row.year}`
        }
        columnVisibilityModel={commonHiddenColumns}
        onFilterChange={handleFilterChange}
        {...dataGridComparisonProps}
        comparisonFilterModel={filterGroup2}
      />
    </PageLayout>
  );
}
