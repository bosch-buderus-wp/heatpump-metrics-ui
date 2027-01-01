import type { GridFilterModel } from "@mui/x-data-grid";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import AzEnergyEvaluation from "../AzEnergyEvaluation";
import BuildingComparison from "../BuildingComparison";

const rpc = vi.hoisted(() =>
  vi.fn((name: string) => ({
    abortSignal: async () => ({
      data:
        name === "get_yearly_energy_points"
          ? [{ heating_id: "a", x: 30, y: 4, coverage: 0.6, monthCount: 5, year: 2025 }]
          : [],
      error: null,
    }),
  })),
);
vi.mock("../../lib/supabaseClient", () => ({ supabase: { rpc } }));
vi.mock("../../hooks/useSystemsWithLocation", () => ({
  useSystemsWithLocation: () => ({
    data: [
      { heating_id: "a", name: "Alpha" },
      { heating_id: "b", name: "Beta" },
    ],
  }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));
vi.mock("../../components/common/charts", () => ({
  AzYearlyEnergyScatterChart: ({ data }: { data: { name: string; extrapolated: boolean }[] }) => (
    <div>
      {data[0]?.name} {String(data[0]?.extrapolated)}
    </div>
  ),
  CategoryBarChart: () => null,
  HeatingSeasonChart: () => null,
}));
vi.mock("../../components/common/data-grid", () => ({
  DataGridWrapper: ({
    rows,
    onFilterModelChange,
  }: {
    rows: unknown[];
    onFilterModelChange: (model: GridFilterModel) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onFilterModelChange({ items: [{ field: "name", operator: "equals", value: "Alpha" }] })
      }
    >
      {rows.length} systems
    </button>
  ),
}));
it("joins yearly points with system metadata and recomputes the profile after filtering", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AzEnergyEvaluation />
    </QueryClientProvider>,
  );
  await screen.findByText("Alpha true");
  expect(rpc).toHaveBeenCalledWith(
    "get_yearly_energy_points",
    expect.objectContaining({ p_system_ids: ["a", "b"], p_exclude_system_consumption: false }),
  );
  fireEvent.click(screen.getByText("2 systems"));
  await waitFor(() =>
    expect(rpc).toHaveBeenLastCalledWith(
      "get_yearly_energy_points",
      expect.objectContaining({ p_system_ids: ["a"] }),
    ),
  );
});
it("loads both building datasets in parallel and reuses them when switching months", async () => {
  rpc.mockClear();
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <BuildingComparison />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(client.isFetching()).toBe(0));
  for (const name of ["get_building_comparison", "get_heating_season_weeks"])
    expect(rpc).toHaveBeenCalledWith(name, expect.objectContaining({ p_system_ids: ["a", "b"] }));
  fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "1" } });
  expect(rpc).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText("2 systems"));
  await waitFor(() => expect(rpc).toHaveBeenCalledTimes(4));
  for (const name of ["get_building_comparison", "get_heating_season_weeks"])
    expect(rpc).toHaveBeenCalledWith(name, expect.objectContaining({ p_system_ids: ["a"] }));
});
