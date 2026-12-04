import { describe, expect, it } from "vitest";
import {
  bandIndex,
  COP_BANDS,
  computeUtilizationPoints,
  knownOutdoorUnits,
  OUTDOOR_TEMPERATURE_BANDS,
  type UtilizationRow,
} from "../utilization";

const MAX = { "7": 2.9 };

function row(time: string, electrical: number | null, thermal: number | null, extra = {}) {
  return {
    heating_id: "a",
    user_id: "u",
    name: "A",
    created_at: `2026-01-10T${time}:00Z`,
    model_odu: "7",
    outdoor_temperature_c: 2,
    electrical_energy_kwh: electrical,
    electrical_energy_heating_kwh: electrical,
    thermal_energy_heating_kwh: thermal,
    ...extra,
  } as UtilizationRow;
}

describe("computeUtilizationPoints", () => {
  it("computes load and COP per hour and skips the first row of a system", () => {
    const points = computeUtilizationPoints(
      [row("02:00", 1.45, 5.8), row("00:00", 9, 9), row("01:00", 2.9, 8.7)],
      MAX,
    );
    expect(points).toHaveLength(2);
    expect(points[0].load).toBeCloseTo(1);
    expect(points[0].cop).toBeCloseTo(3);
    expect(points[1].load).toBeCloseTo(0.5);
    expect(points[1].cop).toBeCloseTo(4);
  });

  it("skips gaps, standby hours, unknown outdoor units and unrealistic values", () => {
    const points = computeUtilizationPoints(
      [
        row("00:00", 1, 3),
        row("03:00", 1, 3), // 3 h gap
        row("04:00", 0.01, 0.05), // standby
        row("05:00", 1, 3, { model_odu: "10" }), // no max power known
        row("06:00", 0.1, 2), // COP 20
        row("07:00", 1, 3),
        row("08:00", 1, 3, { electrical_energy_kwh: 2.5 }), // hot water in the same hour
      ],
      MAX,
    );
    expect(points.map((p) => p.created_at)).toEqual(["2026-01-10T07:00:00Z"]);
  });

  it("uses each system's own previous measurement for the interval", () => {
    const points = computeUtilizationPoints(
      [
        row("00:00", 1, 3),
        row("00:30", 1, 3, { heating_id: "b" }),
        row("01:00", 1, 3),
        row("01:30", 1, 3, { heating_id: "b" }),
      ],
      MAX,
    );
    expect(points.map((p) => p.heating_id).sort()).toEqual(["a", "b"]);
  });
});

describe("bands", () => {
  it("assigns values to the band with inclusive lower bound", () => {
    expect(OUTDOOR_TEMPERATURE_BANDS[bandIndex(-12, OUTDOOR_TEMPERATURE_BANDS)].id).toBe(
      "< -10 °C",
    );
    expect(OUTDOOR_TEMPERATURE_BANDS[bandIndex(0, OUTDOOR_TEMPERATURE_BANDS)].id).toBe("0 … 5 °C");
    expect(COP_BANDS[bandIndex(5, COP_BANDS)].id).toBe("≥ 5");
    expect(bandIndex(null, COP_BANDS)).toBe(-1);
  });

  it("only lists outdoor units with a known maximum power", () => {
    expect(knownOutdoorUnits("cs5800_6800")).toEqual(["7"]);
    expect(knownOutdoorUnits("cs3800")).toEqual([]);
  });
});
