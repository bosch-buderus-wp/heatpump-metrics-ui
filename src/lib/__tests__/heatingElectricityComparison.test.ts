import { describe, expect, it } from "vitest";
import {
  compareHeatingElectricity,
  type HeatingElectricityDay,
  prepareHeatingElectricityDays,
} from "../heatingElectricityComparison";

function days(id: string, y: number, count = 3): HeatingElectricityDay[] {
  return Array.from({ length: count }, (_, day) => ({
    heating_id: id,
    date: `2026-01-${String(day + 1).padStart(2, "0")}`,
    outdoor_temperature_c: -0.5,
    electrical_energy_heating_kwh: y,
    thermal_energy_heating_kwh: y * 4,
  }));
}

describe("heating electricity comparison", () => {
  it("weights each eligible system equally and excludes the selected system", () => {
    const rows = [
      ...days("selected", 50),
      ...days("many days", 5, 20),
      ...days("b", 10),
      ...days("c", 15),
      ...days("d", 20),
      ...days("e", 25),
      ...days("too few days", 40, 2),
    ];
    const comparison = compareHeatingElectricity(
      prepareHeatingElectricityDays(rows, "2026-02-01"),
      "selected",
    );
    expect(comparison).toEqual([{ start: -4, end: 0, low: 10, median: 15, high: 20, count: 5 }]);
  });

  it("ignores incomplete and invalid days and hides underpopulated intervals", () => {
    const rows = [...days("a", 16), ...days("b", 150), ...days("c", 0)];
    const prepared = prepareHeatingElectricityDays(rows, "2026-01-03");
    expect(prepared.map(({ id, date }) => [id, date])).toEqual([
      ["a", "2026-01-01"],
      ["a", "2026-01-02"],
    ]);
    expect(compareHeatingElectricity(prepared, undefined)).toEqual([]);
  });
});
