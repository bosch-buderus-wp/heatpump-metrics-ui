import { Checkbox, FormControlLabel } from "@mui/material";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { AzBarChart, HistogramChart } from "../components/common/charts";
import { DataGridWrapper } from "../components/common/data-grid";
import { GridViewToggle } from "../components/common/data-grid/GridViewToggle";
import { ChartUtilityFrame, PageLayout } from "../components/common/layout";
import { MetricModeToggle, ViewModeToggle } from "../components/ui";
import { type Period, useOverviewChart } from "../hooks/useOverviewChart";
import { useSystemGrid } from "../hooks/useSystemGrid";
import { formatDate } from "../lib/dateFormatting";
import { DailyMeasurements } from "./DailyMeasurements";
import { OverviewMeasurements } from "./OverviewMeasurements";
import { PeriodMeasurements } from "./PeriodMeasurements";

type ViewMode = "timeSeries" | "distribution";
type MetricMode = "cop" | "energy";

const hours = Array.from({ length: 24 }, (_, hour) => String(hour));

const months = Array.from({ length: 12 }, (_, i) => String(i + 1));
export function Overview({ period, children }: { period: Period; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage || i18n?.language || "de";
  const [gridView, setGridView] = useState<"systems" | "measurements">("systems");
  const [completeOnly, setCompleteOnly] = useState(false);
  const disabled = period.kind === "daily" && !period.day;
  const [viewMode, setViewMode] = useState<ViewMode>("timeSeries");
  const [metricMode, setMetricMode] = useState<MetricMode>("cop");

  const { systems, selected, close, comparison: filters, gridProps } = useSystemGrid(disabled);
  const distribution = viewMode === "distribution";
  const { series, comparison, histogramDataSource, rows, error, loading, gridLoading } =
    useOverviewChart(period, distribution, completeOnly, filters, systems.data);
  const filterSection = (
    <div className="filter-container">
      {children}
      {distribution && period.kind === "yearly" && (
        <FormControlLabel
          className="page-complete-data-checkbox"
          control={
            <Checkbox checked={completeOnly} onChange={(e) => setCompleteOnly(e.target.checked)} />
          }
          label={t("charts.completeDataOnly")}
        />
      )}
      <ViewModeToggle
        viewMode={viewMode}
        onChange={(mode) => {
          if (mode === viewMode) return;
          setViewMode(mode);
          setCompleteOnly(period.kind === "yearly" && mode === "distribution");
        }}
      />
      <MetricModeToggle metricMode={metricMode} onChange={setMetricMode} />
    </div>
  );
  const index =
    period.kind === "daily"
      ? { indexField: "hour", indexLabel: "common.hour", indexValues: hours }
      : period.kind === "monthly"
        ? {
            indexField: "date",
            indexLabel: "common.date",
            indexFormatter: (date: string) => formatDate(date, locale, { day: "2-digit" }),
          }
        : { indexField: "month", indexLabel: "common.month", indexValues: months };
  const toggle = <GridViewToggle gridView={gridView} onChange={setGridView} />;
  return (
    <PageLayout
      titleKey={`${period.kind}.title`}
      infoKey={`${period.kind}.info`}
      error={systems.error ?? error}
      isLoading={systems.isLoading || loading}
      showSystemConsumptionToggle
      chartControls={filterSection}
      chart={
        viewMode === "timeSeries" ? (
          <ChartUtilityFrame>
            <AzBarChart
              data={series}
              comparisonGroups={comparison}
              {...index}
              aggregateData={true}
              metricMode={metricMode}
            />
          </ChartUtilityFrame>
        ) : (
          <HistogramChart
            data={histogramDataSource}
            metricMode={metricMode}
            statsTitle={t(
              `charts.${period.kind}${metricMode === "energy" ? "Energy" : "Cop"}Stats`,
            )}
            binSize={period.kind === "daily" && metricMode === "energy" ? 5 : 0.5}
          />
        )
      }
    >
      {gridView === "measurements" ? (
        <OverviewMeasurements
          key={viewMode}
          toolbarStart={toggle}
          indexField={index.indexField}
          distribution={distribution}
          metricMode={metricMode}
          series={series}
          comparison={comparison}
          histogramDataSource={histogramDataSource}
          rows={rows}
          loading={loading}
        />
      ) : (
        <DataGridWrapper
          toolbarStart={toggle}
          rows={rows}
          {...gridProps}
          loading={systems.isLoading || gridLoading}
          comparisonFilterModel={filters.filterGroup2}
        />
      )}
      {selected &&
        (period.kind === "daily" ? (
          <DailyMeasurements system={selected} date={period.day} onClose={close} />
        ) : (
          <PeriodMeasurements system={selected} period={period} onClose={close} />
        ))}
    </PageLayout>
  );
}
