import type { QueryClient } from "@tanstack/react-query";

type Change =
  | { kind: "measurement" }
  | { kind: "month"; heatingId?: string }
  | { kind: "system"; userId?: string; deleted?: boolean };

const counts = ["homeStats", "system_record_counts"];
const measurementResults = [
  ...counts,
  "measurement_deltas_view",
  "daily",
  "monthly",
  "building-comparison-heating-season",
  "sample_daily_values_by_system_ids",
  "heating-load",
  "heating-electricity-days",
  "heating-electricity-bands",
];
const monthlyResults = [...counts, "yearly", "monthly_all_for_az_energy", "building-comparison"];
const systemResults = new Set([
  ...measurementResults,
  ...monthlyResults,
  "systems-with-location",
  "insights-monthly",
]);

export async function refreshMetrics(client: QueryClient, change: Change) {
  if (change.kind === "system") {
    // A family change must evict old results before they can be shown again.
    client.removeQueries({ predicate: (query) => systemResults.has(String(query.queryKey[0])) });
    await client.invalidateQueries({ queryKey: ["heating_system", change.userId] });
    if (change.deleted) {
      client.removeQueries({ queryKey: ["monthly_values"] });
      client.removeQueries({ queryKey: ["measurements"] });
    }
    return;
  }
  const keys = change.kind === "month" ? monthlyResults : measurementResults;
  const queries = keys.map((key) => client.invalidateQueries({ queryKey: [key] }));
  if (change.kind === "month") {
    queries.push(client.invalidateQueries({ queryKey: ["monthly_values", change.heatingId] }));
  }
  await Promise.all(queries);
}
