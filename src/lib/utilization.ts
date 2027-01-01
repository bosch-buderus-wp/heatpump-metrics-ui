/**
 * Load (utilization) of the outdoor unit, derived from hourly measurement deltas.
 *
 * Load = electrical heating energy per hour / maximum electrical power of the outdoor unit.
 * A load of 1 means the compressor ran at full speed for the whole hour.
 * Only heating energy is used, and hours in which hot water or the electric heater also ran
 * (total electricity above heating electricity) are left out, so they do not distort the picture.
 */

/**
 * Maximum electrical power input (kW) per outdoor unit type class and model family.
 * Only measured values are listed; type classes without a value are left out of the evaluation.
 * 7 kW: about 2.9 kWh per hour at full compressor speed (Bosch CS5800/6800i AW 7, Buderus WLW176/186i 7).
 */
export const MAX_ELECTRICAL_POWER_KW: Record<string, Partial<Record<string, number>>> = {
  cs5800_6800: {
    "7": 2.9,
  },
};

export function maxPowerTableForFamily(family: string): Partial<Record<string, number>> {
  return MAX_ELECTRICAL_POWER_KW[family] ?? {};
}

export function knownOutdoorUnits(family: string): string[] {
  return Object.keys(maxPowerTableForFamily(family));
}

// A delta is only used if it covers roughly one hour.
const MIN_INTERVAL_H = 0.75;
const MAX_INTERVAL_H = 1.25;
// Below this the compressor was off (standby only); such hours say nothing about the load.
const MIN_ELECTRICAL_KW = 0.05;
// More non-heating electricity than this in an hour means hot water or the electric heater ran too.
const MAX_NON_HEATING_KWH = 0.05;
const MAX_REALISTIC_COP = 10;
const MAX_REALISTIC_LOAD = 1.2;

export interface UtilizationRow {
  heating_id: string | null;
  user_id: string | null;
  name: string | null;
  created_at: string | null;
  model_odu: string | null;
  outdoor_temperature_c: number | null;
  electrical_energy_kwh: number | null;
  electrical_energy_heating_kwh: number | null;
  thermal_energy_heating_kwh: number | null;
}

export interface UtilizationPoint {
  heating_id: string;
  user_id: string | null;
  name: string | null;
  created_at: string;
  load: number;
  cop: number;
  outdoor_temperature_c: number | null;
}

/**
 * Turns measurement deltas into one point per system and hour.
 * Each delta covers the time since the system's previous measurement, so the interval
 * is taken from the previous row of the same system. The first row of each system is
 * skipped because its interval is unknown.
 */
export function computeUtilizationPoints(
  rows: UtilizationRow[],
  maxPowerByOdu: Partial<Record<string, number>>,
): UtilizationPoint[] {
  const bySystem = new Map<string, UtilizationRow[]>();
  for (const row of rows) {
    if (!row.heating_id || !row.created_at) continue;
    const list = bySystem.get(row.heating_id);
    if (list) list.push(row);
    else bySystem.set(row.heating_id, [row]);
  }

  const points: UtilizationPoint[] = [];
  for (const [heatingId, list] of bySystem) {
    list.sort((a, b) => Date.parse(a.created_at as string) - Date.parse(b.created_at as string));
    for (let i = 1; i < list.length; i++) {
      const row = list[i];
      const maxPower = row.model_odu != null ? maxPowerByOdu[row.model_odu] : undefined;
      if (!maxPower) continue;

      const hours =
        (Date.parse(row.created_at as string) - Date.parse(list[i - 1].created_at as string)) /
        3_600_000;
      if (!(hours >= MIN_INTERVAL_H && hours <= MAX_INTERVAL_H)) continue;

      const electrical = row.electrical_energy_heating_kwh;
      const thermal = row.thermal_energy_heating_kwh;
      if (electrical == null || thermal == null) continue;
      const total = row.electrical_energy_kwh;
      if (total != null && total - electrical > MAX_NON_HEATING_KWH) continue;
      const electricalPower = electrical / hours;
      if (electricalPower < MIN_ELECTRICAL_KW || thermal <= 0) continue;

      const cop = thermal / electrical;
      const load = electricalPower / maxPower;
      if (cop > MAX_REALISTIC_COP || load > MAX_REALISTIC_LOAD) continue;

      points.push({
        heating_id: heatingId,
        user_id: row.user_id,
        name: row.name,
        created_at: row.created_at as string,
        load,
        cop,
        outdoor_temperature_c: row.outdoor_temperature_c,
      });
    }
  }
  return points;
}

export interface ColorBand {
  id: string;
  min: number;
  max: number;
  color: string;
}

// Cold (blue) to warm (red), like the plots in the proposal.
export const OUTDOOR_TEMPERATURE_BANDS: ColorBand[] = [
  { id: "< -10 °C", min: Number.NEGATIVE_INFINITY, max: -10, color: "#1e3a8a" },
  { id: "-10 … -5 °C", min: -10, max: -5, color: "#2563eb" },
  { id: "-5 … 0 °C", min: -5, max: 0, color: "#06b6d4" },
  { id: "0 … 5 °C", min: 0, max: 5, color: "#84cc16" },
  { id: "5 … 10 °C", min: 5, max: 10, color: "#facc15" },
  { id: "10 … 15 °C", min: 10, max: 15, color: "#f97316" },
  { id: "≥ 15 °C", min: 15, max: Number.POSITIVE_INFINITY, color: "#dc2626" },
];

// Low (blue) to high (red) COP.
export const COP_BANDS: ColorBand[] = [
  { id: "< 2", min: Number.NEGATIVE_INFINITY, max: 2, color: "#1e3a8a" },
  { id: "2 … 3", min: 2, max: 3, color: "#06b6d4" },
  { id: "3 … 4", min: 3, max: 4, color: "#84cc16" },
  { id: "4 … 5", min: 4, max: 5, color: "#f97316" },
  { id: "≥ 5", min: 5, max: Number.POSITIVE_INFINITY, color: "#dc2626" },
];

/** Index of the band containing value (lower bound inclusive), or -1 for null. */
export function bandIndex(value: number | null | undefined, bands: ColorBand[]): number {
  if (value == null || !Number.isFinite(value)) return -1;
  return bands.findIndex((band) => value >= band.min && value < band.max);
}
