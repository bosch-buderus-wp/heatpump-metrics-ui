import { describe, expect, it } from "vitest";
import { buildingBars, createHeatingSeasonWeekData } from "../buildingEnergyComparison";

const translate = (key: string) =>
  key === "buildingComparison.unknown"
    ? "Unbekannt"
    : key.replace("models.building_energy_standard.", "");

describe("buildingBars", () => {
  const rows = [
    { standard: "unknown", period: null, value: 35, sample_size: 3 },
    { standard: "kfw_55", period: 0, value: 31, sample_size: 4 },
    { standard: "kfw_55", period: 2, value: 8, sample_size: 2 },
  ];
  it("distinguishes winter temperatures from annual demand", () => {
    expect(buildingBars(rows, null, translate)).toEqual([
      { category: "Unbekannt", value: 35, sampleSize: 3 },
    ]);
    expect(buildingBars(rows, 0, translate)).toEqual([
      { category: "kfw_55", value: 31, sampleSize: 4 },
    ]);
  });
  it("selects just the chosen month", () => {
    expect(buildingBars(rows, 2, translate)).toEqual([
      { category: "kfw_55", value: 8, sampleSize: 2 },
    ]);
    expect(buildingBars(rows, 3, translate)).toEqual([]);
  });
});
describe("heating season", () => {
  it("fills missing weeks, reports half-active groups and clips the final week", () => {
    const [data] = createHeatingSeasonWeekData(
      [
        { standard: "kfw_55", week_index: 0, active_count: 1, sample_size: 2 },
        { standard: "kfw_55", week_index: 52, active_count: 1, sample_size: 3 },
      ],
      2026,
      translate,
    );
    expect(data.weeks).toHaveLength(53);
    expect(data.weeks[0]).toMatchObject({
      active: true,
      activeShare: 0.5,
      sampleSize: 2,
      startDate: "2026-01-01",
      endDate: "2026-01-07",
    });
    expect(data.weeks[1]).toMatchObject({ active: false, activeShare: 0, sampleSize: 0 });
    expect(data.weeks[52]).toMatchObject({
      active: false,
      startDate: "2026-12-31",
      endDate: "2026-12-31",
    });
  });
  it("keeps the last two days of leap years", () => {
    const [data] = createHeatingSeasonWeekData(
      [{ standard: "unknown", week_index: 52, active_count: 0, sample_size: 0 }],
      2028,
      translate,
    );
    expect(data.weeks[52]).toMatchObject({
      startDate: "2028-12-30",
      endDate: "2028-12-31",
      activeShare: 0,
    });
    expect(createHeatingSeasonWeekData(undefined, 2028, translate)).toEqual([]);
  });
});
