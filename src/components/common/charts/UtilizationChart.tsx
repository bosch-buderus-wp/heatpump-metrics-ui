import { Button, ButtonGroup } from "@mui/material";
import { ResponsiveScatterPlotCanvas } from "@nivo/scatterplot";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDate } from "../../../lib/dateFormatting";
import {
  bandIndex,
  COP_BANDS,
  type ColorBand,
  OUTDOOR_TEMPERATURE_BANDS,
  type UtilizationPoint,
} from "../../../lib/utilization";
import { ChartUtilityFrame } from "../layout/ChartUtilityFrame";

export type UtilizationChartMode = "copOverLoad" | "loadOverTemperature";

interface PointData {
  x: number;
  y: number;
  point: UtilizationPoint;
}

interface UtilizationChartProps {
  points: UtilizationPoint[];
}

/** Groups points into one series per color band, so each band gets its own color and legend entry. */
function toSeries(
  points: UtilizationPoint[],
  mode: UtilizationChartMode,
  bands: ColorBand[],
): { id: string; data: PointData[] }[] {
  const series = bands.map((band) => ({ id: band.id, data: [] as PointData[] }));
  for (const point of points) {
    const colorValue = mode === "copOverLoad" ? point.outdoor_temperature_c : point.cop;
    const index = bandIndex(colorValue, bands);
    if (index < 0) continue;
    if (mode === "copOverLoad") {
      series[index].data.push({ x: point.load, y: point.cop, point });
    } else if (point.outdoor_temperature_c != null) {
      series[index].data.push({ x: point.outdoor_temperature_c, y: point.load * 100, point });
    }
  }
  return series.filter((serie) => serie.data.length > 0);
}

export function UtilizationChart({ points }: UtilizationChartProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage || i18n?.language || "de";
  const [mode, setMode] = useState<UtilizationChartMode>("copOverLoad");

  const bands = mode === "copOverLoad" ? OUTDOOR_TEMPERATURE_BANDS : COP_BANDS;
  const series = useMemo(() => toSeries(points, mode, bands), [points, mode, bands]);
  const colorById = useMemo(() => new Map(bands.map((band) => [band.id, band.color])), [bands]);

  if (points.length === 0) {
    return (
      <div className="chart-no-data-card card">
        <p className="muted">{t("charts.noData")}</p>
      </div>
    );
  }

  const isCopOverLoad = mode === "copOverLoad";

  return (
    <>
      <div className="chart-legend-controls">
        <ButtonGroup size="small" variant="outlined">
          <Button
            onClick={() => setMode("copOverLoad")}
            variant={isCopOverLoad ? "contained" : "outlined"}
          >
            {t("utilization.copOverLoad")}
          </Button>
          <Button
            onClick={() => setMode("loadOverTemperature")}
            variant={isCopOverLoad ? "outlined" : "contained"}
          >
            {t("utilization.loadOverTemperature")}
          </Button>
        </ButtonGroup>
      </div>
      <ChartUtilityFrame>
        <ResponsiveScatterPlotCanvas
          // biome-ignore lint/suspicious/noExplicitAny: Nivo's ScatterPlot type is complex
          data={series as any}
          margin={{ top: 10, right: 130, bottom: 50, left: 55 }}
          xScale={
            isCopOverLoad
              ? { type: "linear", min: 0, max: "auto" }
              : { type: "linear", min: "auto", max: "auto" }
          }
          yScale={
            isCopOverLoad
              ? { type: "linear", min: 0, max: "auto" }
              : { type: "linear", min: 0, max: "auto" }
          }
          colors={(node: { serieId: string | number }) =>
            colorById.get(String(node.serieId)) ?? "#999999"
          }
          nodeSize={4}
          axisBottom={{
            tickSize: 5,
            tickPadding: 5,
            legend: isCopOverLoad ? t("utilization.loadAxis") : t("common.outdoorTemperature"),
            legendPosition: "middle",
            legendOffset: 36,
          }}
          axisLeft={{
            tickSize: 5,
            tickPadding: 5,
            legend: isCopOverLoad ? t("charts.azValue") : t("utilization.loadPercentAxis"),
            legendPosition: "middle",
            legendOffset: -45,
          }}
          tooltip={({ node }) => {
            const { point } = node.data as unknown as PointData;
            return (
              <div className="chart-tooltip">
                <div className="chart-tooltip-header">{point.name || point.heating_id}</div>
                <div className="chart-tooltip-item">
                  <span className="chart-tooltip-text">
                    {formatDate(point.created_at, locale)}{" "}
                    {new Date(point.created_at).toLocaleTimeString(locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="chart-tooltip-item">
                  <span className="chart-tooltip-text">
                    {t("utilization.load")}: <strong>{Math.round(point.load * 100)} %</strong>
                  </span>
                </div>
                <div className="chart-tooltip-item">
                  <span className="chart-tooltip-text">
                    {t("common.azHeating")}: <strong>{point.cop.toFixed(2)}</strong>
                  </span>
                </div>
                {point.outdoor_temperature_c != null && (
                  <div className="chart-tooltip-item">
                    <span className="chart-tooltip-text">
                      {t("common.outdoorTemperature")}:{" "}
                      <strong>{point.outdoor_temperature_c.toFixed(1)} °C</strong>
                    </span>
                  </div>
                )}
              </div>
            );
          }}
          legends={[
            {
              anchor: "right",
              direction: "column",
              justify: false,
              translateX: 120,
              translateY: 0,
              itemWidth: 100,
              itemHeight: 18,
              itemsSpacing: 2,
              symbolSize: 12,
              symbolShape: "circle",
              itemDirection: "left-to-right",
            },
          ]}
        />
      </ChartUtilityFrame>
      <p className="muted">
        {isCopOverLoad ? t("utilization.colorByTemperature") : t("utilization.colorByCop")}
      </p>
    </>
  );
}
