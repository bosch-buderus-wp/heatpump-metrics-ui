import type { CategoryBarChartRow } from "../components/common/charts";
import type { Database } from "../types/database.types";

type Functions = Database["public"]["Functions"];
type ComparisonRows = Functions["get_building_comparison"]["Returns"];
type SeasonRows = Functions["get_heating_season_weeks"]["Returns"];

export interface HeatingSeasonWeekDataRow {
  category: string;
  weeks: {
    startDate: string;
    endDate: string;
    month: number;
    active: boolean;
    activeShare: number;
    sampleSize: number;
  }[];
}

function category(standard: string, t: (key: string) => string) {
  return t(
    standard === "unknown"
      ? "buildingComparison.unknown"
      : `models.building_energy_standard.${standard}`,
  );
}

export function buildingBars(
  rows: ComparisonRows | undefined,
  period: number | null,
  t: (key: string) => string,
): CategoryBarChartRow[] {
  return (rows ?? [])
    .filter((row) => row.period === period)
    .map((row) => ({
      category: category(row.standard, t),
      value: row.value,
      sampleSize: row.sample_size,
    }));
}

export function createHeatingSeasonWeekData(
  rows: SeasonRows | undefined,
  year: number,
  t: (key: string) => string,
): HeatingSeasonWeekDataRow[] {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const day = 86400000;
  const byStandard = new Map<string, Map<number, SeasonRows[number]>>();
  for (const row of rows ?? []) {
    const weeks = byStandard.get(row.standard) ?? new Map<number, SeasonRows[number]>();
    weeks.set(row.week_index, row);
    byStandard.set(row.standard, weeks);
  }
  return [...byStandard]
    .map(([standard, values]) => ({
      category: category(standard, t),
      weeks: Array.from({ length: Math.ceil((end - start) / (7 * day)) }, (_, index) => {
        const weekStart = new Date(start + index * 7 * day);
        const weekEnd = new Date(Math.min(weekStart.getTime() + 6 * day, end - day));
        const row = values.get(index);
        const activeShare = row?.sample_size ? row.active_count / row.sample_size : 0;
        return {
          startDate: weekStart.toISOString().slice(0, 10),
          endDate: weekEnd.toISOString().slice(0, 10),
          month: weekStart.getUTCMonth() + 1,
          active: activeShare >= 0.5,
          activeShare,
          sampleSize: row?.sample_size ?? 0,
        };
      }),
    }))
    .sort((a, b) => a.category.localeCompare(b.category));
}
