import { filterRealisticDataForCharts } from "./dataQuality";

export interface HeatingElectricityDay {
  heating_id: string | null;
  date: string | null;
  outdoor_temperature_c: number | null;
  electrical_energy_heating_kwh: number | null;
  thermal_energy_heating_kwh: number | null;
}

export const TEMPERATURE_BIN_WIDTH = 4;
const MIN_SYSTEMS = 5;
const MIN_DAYS = 3;

function quantile(values: number[], fraction: number) {
  const index = (values.length - 1) * fraction;
  const lower = Math.floor(index);
  return values[lower] + (values[Math.ceil(index)] - values[lower]) * (index - lower);
}

export function prepareHeatingElectricityDays(rows: HeatingElectricityDay[], today: string) {
  return filterRealisticDataForCharts(
    rows.map((row) => ({ ...row, qualityPeriod: "day" as const })),
  ).flatMap((row) => {
    const {
      heating_id: id,
      date,
      outdoor_temperature_c: x,
      electrical_energy_heating_kwh: y,
    } = row;
    if (
      !id ||
      !date ||
      date >= today ||
      x == null ||
      !Number.isFinite(x) ||
      x < -40 ||
      x > 40 ||
      y == null ||
      !Number.isFinite(y) ||
      y <= 0 ||
      !(row.thermal_energy_heating_kwh != null && row.thermal_energy_heating_kwh > 0)
    )
      return [];
    return [{ id, date, x, y }];
  });
}

export function compareHeatingElectricity(
  days: ReturnType<typeof prepareHeatingElectricityDays>,
  selectedId: string | undefined,
) {
  const byBin = new Map<number, Map<string, number[]>>();

  for (const day of days) {
    if (day.id === selectedId) continue;
    const bin = Math.floor(day.x / TEMPERATURE_BIN_WIDTH) * TEMPERATURE_BIN_WIDTH;
    const systems = byBin.get(bin) ?? new Map<string, number[]>();
    const values = systems.get(day.id) ?? [];
    values.push(day.y);
    systems.set(day.id, values);
    byBin.set(bin, systems);
  }

  return [...byBin]
    .sort(([a], [b]) => a - b)
    .flatMap(([start, systems]) => {
      const medians = [...systems.values()]
        .filter((values) => values.length >= MIN_DAYS)
        .map((values) =>
          quantile(
            values.sort((a, b) => a - b),
            0.5,
          ),
        )
        .sort((a, b) => a - b);
      return medians.length < MIN_SYSTEMS
        ? []
        : [
            {
              start,
              end: start + TEMPERATURE_BIN_WIDTH,
              low: quantile(medians, 0.25),
              median: quantile(medians, 0.5),
              high: quantile(medians, 0.75),
              count: medians.length,
            },
          ];
    });
}
