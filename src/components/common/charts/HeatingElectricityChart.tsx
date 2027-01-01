import { ResponsiveScatterPlot, type ScatterPlotLayerProps } from "@nivo/scatterplot";
import { useTranslation } from "react-i18next";
import { CHART_COLORS } from "../../../lib/chartTheme";
import { formatDate } from "../../../lib/dateFormatting";
import type {
  compareHeatingElectricity,
  prepareHeatingElectricityDays,
} from "../../../lib/heatingElectricityComparison";
import { ChartUtilityFrame } from "../layout/ChartUtilityFrame";

type Point = { x: number; y: number; date?: string; band?: number };

export function HeatingElectricityChart({
  comparison,
  isLoading,
  systemName,
}: {
  comparison: {
    bands: ReturnType<typeof compareHeatingElectricity>;
    selected: ReturnType<typeof prepareHeatingElectricityDays>;
  };
  isLoading: boolean;
  systemName?: string;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage || i18n.language;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const { bands, selected } = comparison;
  const xLimits = [
    ...bands.flatMap(({ start, end }) => [start, end]),
    ...selected.map(({ x }) => x),
  ];

  function ComparisonBand({ xScale, yScale }: ScatterPlotLayerProps<Point>) {
    return (
      <g pointerEvents="none">
        {bands.map(({ start, end, low, high, median }) => (
          <g key={start}>
            <rect
              x={xScale(start)}
              y={yScale(high)}
              width={xScale(end) - xScale(start)}
              height={yScale(low) - yScale(high)}
              fill={CHART_COLORS.primary}
              fillOpacity={0.24}
            />
            <line
              x1={xScale(start)}
              x2={xScale(end)}
              y1={yScale(median)}
              y2={yScale(median)}
              stroke={CHART_COLORS.regression}
              strokeWidth={2}
            />
          </g>
        ))}
      </g>
    );
  }

  const legend = [
    bands.length > 0 && t("heatingElectricity.legend"),
    selected.length > 0 &&
      systemName &&
      t("heatingElectricity.selectedLegend", { name: systemName }),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <ChartUtilityFrame isLoading={isLoading} utility={legend}>
      {xLimits.length ? (
        <ResponsiveScatterPlot<Point>
          data={[
            {
              id: "reference",
              data: bands.map((band, index) => ({
                x: (band.start + band.end) / 2,
                y: band.median,
                band: index,
              })),
            },
            { id: "selected", data: selected },
          ]}
          margin={{ top: 16, right: 24, bottom: 60, left: 65 }}
          xScale={{
            type: "linear",
            min: Math.floor(Math.min(...xLimits)) - 1,
            max: Math.ceil(Math.max(...xLimits)) + 1,
          }}
          yScale={{
            type: "linear",
            min: 0,
            max:
              Math.max(1, ...bands.map(({ high }) => high), ...selected.map(({ y }) => y)) * 1.08,
          }}
          axisBottom={{
            legend: t("heatingElectricity.temperature"),
            legendPosition: "middle",
            legendOffset: 42,
          }}
          axisLeft={{
            legend: t("heatingElectricity.energy"),
            legendPosition: "middle",
            legendOffset: -49,
          }}
          layers={["grid", ComparisonBand, "axes", "nodes", "mesh"]}
          colors={({ serieId }) =>
            serieId === "selected" ? CHART_COLORS.user : CHART_COLORS.regression
          }
          nodeSize={({ serieId }) => (serieId === "selected" ? 8 : 5)}
          role="img"
          ariaLabel={t("heatingElectricity.title")}
          tooltip={({ node }) => {
            const point = node.data;
            const band = point.band == null ? undefined : bands[point.band];
            return (
              <div className="chart-tooltip chart-tooltip-heating-electricity">
                <div className="chart-tooltip-header">
                  {band
                    ? t("heatingElectricity.temperatureRange", {
                        start: number.format(band.start),
                        end: number.format(band.end),
                      })
                    : point.date && formatDate(point.date, locale)}
                </div>
                {band ? (
                  <>
                    <div>
                      {t("heatingElectricity.median", { value: number.format(band.median) })}
                    </div>
                    <div>
                      {t("heatingElectricity.range", {
                        low: number.format(band.low),
                        high: number.format(band.high),
                      })}
                    </div>
                    <div>{t("heatingElectricity.systemCount", { count: band.count })}</div>
                  </>
                ) : (
                  <div>
                    {number.format(point.x)} °C · {number.format(point.y)} kWh
                  </div>
                )}
              </div>
            );
          }}
        />
      ) : (
        <div className="chart-no-data">{t("heatingElectricity.insufficient")}</div>
      )}
    </ChartUtilityFrame>
  );
}
