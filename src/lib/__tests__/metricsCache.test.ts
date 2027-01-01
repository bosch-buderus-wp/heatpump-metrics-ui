import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";
import { refreshMetrics } from "../metricsCache";

it("refreshes dependent results across families while keeping independent data", async () => {
  const client = new QueryClient();
  const meters = [
    "daily",
    "monthly",
    "measurement_deltas_view",
    "heating-load",
    "heating-electricity-days",
    "heating-electricity-bands",
    "sample_daily_values_by_system_ids",
    "building-comparison-heating-season",
  ];
  const months = ["yearly", "monthly_all_for_az_energy", "building-comparison"];
  const keys = [
    ...meters,
    ...months,
    "homeStats",
    "system_record_counts",
    "systems-with-location",
    "profile",
  ];
  for (const kind of ["measurement", "month"] as const) {
    for (const key of keys) client.setQueryData([key, "family"], 1);
    await refreshMetrics(client, kind === "month" ? { kind, heatingId: "a" } : { kind });
    const dirty = keys.filter((k) => client.getQueryState([k, "family"])?.isInvalidated);
    expect(dirty).toEqual([
      ...(kind === "measurement" ? meters : months),
      "homeStats",
      "system_record_counts",
    ]);
  }
  await refreshMetrics(client, { kind: "system", userId: "owner" });
  expect(client.getQueriesData({})).toEqual([[["profile", "family"], 1]]);
});
