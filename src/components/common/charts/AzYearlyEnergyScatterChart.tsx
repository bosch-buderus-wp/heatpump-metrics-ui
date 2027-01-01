import { Tooltip } from "@mui/material";
import { ResponsiveScatterPlot } from "@nivo/scatterplot";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CHART_COLORS } from "../../../lib/chartTheme";
import { loessSmoothWeighted } from "../../../lib/regressionUtils";
import { ChartUtilityFrame } from "../layout/ChartUtilityFrame";
import { CollapsibleChartStats } from "../layout/CollapsibleChartStats";

export interface YearlyEnergyScatterDataPoint {
  x: number;
  y: number;
  heating_id?: string | null;
  name?: string | null;
  user_id?: string | null;
  year?: number;
  coverage: number;
  extrapolated: boolean;
  monthCount: number;
}

interface AzYearlyEnergyScatterChartProps {
  data: YearlyEnergyScatterDataPoint[];
  currentUserId?: string | null;
}

const REFERENCE_ENERGY_VALUES = [30, 60, 90, 120] as const;
export function AzYearlyEnergyScatterChart({
  data,
  currentUserId,
}: AzYearlyEnergyScatterChartProps) {
  const { t } = useTranslation();
  const [statsExpanded, setStatsExpanded] = useState(false);
  const azHeatingKey = t("common.azHeating");
  const mySeriesId = `${t("charts.myPrefix")}${azHeatingKey}`;
  const { scatterData, loessSmoother, curveData } = useMemo(() => {
    const points = data;

    const loessBandwidth = points.length < 20 ? 1 : 0.8;
    const loessWeights = points.map((point) => point.coverage ** 2);
    const smoother =
      points.length >= 3 ? loessSmoothWeighted(points, loessWeights, loessBandwidth) : null;

    let loessCurveData: YearlyEnergyScatterDataPoint[] = [];
    if (points.length >= 3 && smoother) {
      const xValues = points.map((p) => p.x);
      const xMin = Math.min(...xValues);
      const xMax = Math.max(...xValues);
      const numPoints = 120;
      const step = (xMax - xMin) / (numPoints - 1);
      const curvePoints = Array.from({ length: numPoints }, (_, index) => {
        const x = xMin + index * step;
        return { x, y: smoother(x) };
      });
      loessCurveData = curvePoints.map((p) => ({
        x: p.x,
        y: p.y,
        coverage: 1,
        extrapolated: false,
        monthCount: 12,
      }));
    }

    const userPoints = currentUserId
      ? points.filter((point) => point.user_id === currentUserId)
      : [];
    const otherPoints = currentUserId
      ? points.filter((point) => point.user_id !== currentUserId)
      : points;

    const series = [
      {
        id: azHeatingKey,
        data: otherPoints,
      },
    ];

    if (userPoints.length > 0) {
      series.push({
        id: mySeriesId,
        data: userPoints,
      });
    }

    if (loessCurveData.length > 0) {
      series.push({
        id: t("charts.regressionCurve"),
        data: loessCurveData,
      });
    }

    return {
      scatterData: series,
      loessSmoother: smoother,
      curveData: loessCurveData,
    };
  }, [data, azHeatingKey, t, currentUserId, mySeriesId]);

  if (!data || data.length === 0) {
    return (
      <div className="chart-no-data-card card">
        <p className="muted">{t("charts.noData")}</p>
      </div>
    );
  }

  return (
    <ChartUtilityFrame
      utility={
        loessSmoother ? (
          <CollapsibleChartStats
            title={t("charts.azYearlyEnergyStats")}
            expanded={statsExpanded}
            onToggle={() => setStatsExpanded(!statsExpanded)}
            expandLabel={t("charts.showStats")}
            collapseLabel={t("charts.hideStats")}
          >
            <div className="chart-stats-grid-4">
              {REFERENCE_ENERGY_VALUES.map((value) => {
                const predictedCop = loessSmoother(value);
                return (
                  <Tooltip
                    key={value}
                    title={t("charts.predictedCopTooltipEnergy")}
                    placement="top"
                  >
                    <div className="chart-stat-item">
                      <span className="chart-stat-label chart-stat-label-mixedcase">
                        {t("common.az_short")} {value} kWh/m²a
                      </span>
                      <span className="chart-stat-value">{predictedCop.toFixed(2)}</span>
                    </div>
                  </Tooltip>
                );
              })}
            </div>
          </CollapsibleChartStats>
        ) : undefined
      }
    >
      <ResponsiveScatterPlot
        // biome-ignore lint/suspicious/noExplicitAny: Nivo's ScatterPlot type is complex
        data={scatterData as any}
        margin={{ top: 10, right: 60, bottom: 70, left: 50 }}
        xScale={{ type: "linear", min: "auto", max: "auto" }}
        yScale={{ type: "linear", min: "auto", max: "auto" }}
        blendMode="normal"
        // biome-ignore lint/suspicious/noExplicitAny: Nivo callback typing is too narrow here
        colors={(node: any) => {
          if (node.serieId === t("charts.regressionCurve")) {
            return CHART_COLORS.regression;
          }
          if (node.serieId === mySeriesId) {
            return CHART_COLORS.user;
          }

          const pointData = (node.data as unknown as Partial<YearlyEnergyScatterDataPoint>) ?? {};
          if (pointData.extrapolated === true) {
            return CHART_COLORS.group2;
          }

          return CHART_COLORS.primary;
        }}
        // biome-ignore lint/suspicious/noExplicitAny: Nivo callback typing is too narrow here
        nodeSize={(node: any) => {
          if (node.serieId === t("charts.regressionCurve")) {
            return 6;
          }

          const pointData = (node.data as unknown as Partial<YearlyEnergyScatterDataPoint>) ?? {};
          return Math.max(6, Math.min(10, 5 + (pointData.coverage ?? 1) * 5));
        }}
        axisTop={null}
        axisRight={null}
        axisBottom={{
          tickSize: 5,
          tickPadding: 5,
          tickRotation: 0,
          legend: t("charts.yearlyHeatingEnergyPerArea"),
          legendPosition: "middle",
          legendOffset: 32,
        }}
        axisLeft={{
          tickSize: 5,
          tickPadding: 5,
          tickRotation: 0,
          legend: azHeatingKey,
          legendPosition: "middle",
          legendOffset: -40,
        }}
        tooltip={({ node }) => {
          const pointData = node.data as YearlyEnergyScatterDataPoint;
          const xValue = typeof pointData?.x === "number" ? pointData.x : 0;
          const yValue = typeof pointData?.y === "number" ? pointData.y : 0;
          const dotColor =
            currentUserId && pointData.user_id === currentUserId
              ? CHART_COLORS.user
              : pointData.extrapolated
                ? CHART_COLORS.group2
                : CHART_COLORS.primary;

          return (
            <div className="chart-tooltip">
              <div className="chart-tooltip-header">{pointData.name || pointData.heating_id}</div>
              {pointData.year != null && (
                <div className="chart-tooltip-item">
                  <span className="chart-tooltip-text">{pointData.year}</span>
                </div>
              )}
              <div className="chart-tooltip-item">
                <span className="chart-tooltip-text">
                  {t("charts.yearlyHeatingEnergyPerArea")}:{" "}
                  <strong>{xValue.toFixed(1)} kWh/m²a</strong>
                </span>
              </div>
              <div className="chart-tooltip-item">
                <span className="chart-tooltip-text">
                  {t("charts.coverage")}: <strong>{(pointData.coverage * 100).toFixed(0)}%</strong>
                </span>
              </div>
              <div className="chart-tooltip-item">
                <span className="chart-tooltip-text">
                  {t("charts.observedMonths")}: <strong>{pointData.monthCount}</strong>
                </span>
              </div>
              {pointData.extrapolated && (
                <div className="chart-tooltip-item">
                  <span className="chart-tooltip-text">
                    {t("charts.extrapolatedFromPartialYear")}
                  </span>
                </div>
              )}
              <div className="chart-tooltip-item">
                <div
                  className="chart-tooltip-indicator chart-tooltip-indicator-bar chart-tooltip-indicator-custom"
                  style={{ backgroundColor: dotColor }}
                />
                <span className="chart-tooltip-text">
                  {azHeatingKey}: <strong>{yValue.toFixed(2)}</strong>
                </span>
              </div>
            </div>
          );
        }}
        layers={[
          "grid",
          "axes",
          // Draw LOESS as a connected path, then keep nodes on top for readability.
          // biome-ignore lint/suspicious/noExplicitAny: Nivo layer typing is complex
          ({ xScale, yScale }: any) => {
            if (!curveData || curveData.length < 2) {
              return null;
            }
            const sorted = [...curveData].sort((a, b) => a.x - b.x);
            const pathData = sorted
              .map((point, index) => {
                const cmd = index === 0 ? "M" : "L";
                return `${cmd}${xScale(point.x)},${yScale(point.y)}`;
              })
              .join(" ");
            return (
              <path
                d={pathData}
                fill="none"
                stroke={CHART_COLORS.regression}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          },
          "nodes",
          "mesh",
          "legends",
        ]}
        legends={[
          {
            anchor: "bottom",
            direction: "row",
            justify: false,
            translateX: 0,
            translateY: 70,
            itemsSpacing: 2,
            itemWidth: 180,
            itemHeight: 20,
            itemDirection: "left-to-right",
            itemOpacity: 0.85,
            symbolSize: 20,
            symbolShape: "circle",
            data: [
              {
                id: azHeatingKey,
                label: azHeatingKey,
                color: CHART_COLORS.primary,
              },
              ...(currentUserId
                ? [
                    {
                      id: mySeriesId,
                      label: mySeriesId,
                      color: CHART_COLORS.user,
                    },
                  ]
                : []),
              {
                id: t("charts.extrapolatedFromPartialYear"),
                label: t("charts.extrapolatedFromPartialYear"),
                color: CHART_COLORS.group2,
              },
              {
                id: t("charts.regressionCurve"),
                label: t("charts.regressionCurve"),
                color: CHART_COLORS.regression,
              },
            ],
            toggleSerie: false,
            effects: [
              {
                on: "hover",
                style: {
                  itemOpacity: 1,
                },
              },
            ],
          },
        ]}
      />
    </ChartUtilityFrame>
  );
}
