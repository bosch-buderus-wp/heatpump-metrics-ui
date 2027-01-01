import type { GridFilterModel } from "@mui/x-data-grid";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import HeatingElectricity from "../HeatingElectricity";

const { system, mockRpc, mockFrom, mockSession } = vi.hoisted(() => {
  const system = {
    heating_id: "selected",
    name: "System A",
    heated_area_m2: 120,
    heating_type: "radiators",
  };
  const makeDay = (heatingId: string, day: number, consumption: number) => ({
    heating_id: heatingId,
    date: `2025-01-0${day}`,
    heated_area_m2: 120,
    outdoor_temperature_c: 2,
    electrical_energy_heating_kwh: consumption,
    thermal_energy_heating_kwh: consumption * 3,
  });
  const mockRpc = vi.fn((_name: string, { p_system_ids }: { p_system_ids: string[] }) => ({
    abortSignal: async () => ({
      data: [{ median: p_system_ids.length <= 2 ? 20 : 10 }],
      error: null,
    }),
  }));
  const mockFrom = vi.fn(() => {
    const builder = {
      select: () => builder,
      eq: () => builder,
      gte: () => builder,
      lt: () => builder,
      order: () => builder,
      abortSignal: async () => ({ data: [makeDay(system.heating_id, 1, 30)], error: null }),
    };
    return builder;
  });
  return {
    system,
    mockRpc,
    mockFrom,
    mockSession: vi.fn<() => { session: { user: { id: string } } | null }>(() => ({
      session: null,
    })),
  };
});

vi.mock("../../lib/supabaseClient", () => ({ supabase: { rpc: mockRpc, from: mockFrom } }));
vi.mock("../../hooks/useSystemsWithLocation", () => ({
  useSystemsWithLocation: () => ({
    data: [
      system,
      { heating_id: "owner", user_id: "me", name: "Own system", heated_area_m2: 150 },
      { heating_id: "lower", name: "Lower bound", heated_area_m2: 90 },
      { heating_id: "outside", name: "Outside", heating_type: "radiators", heated_area_m2: 151 },
      { heating_id: "unknown", name: "Unknown area", heated_area_m2: null },
    ],
  }),
}));
vi.mock("../../components/common/layout", () => ({
  PageLayout: ({
    chart,
    chartControls,
    children,
  }: {
    chart: React.ReactNode;
    chartControls: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <>
      {chartControls}
      {chart}
      {children}
    </>
  ),
}));
vi.mock("../../components/common/layout/Layout", () => ({
  useSession: mockSession,
}));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("../../components/common/charts/HeatingElectricityChart", () => ({
  HeatingElectricityChart: ({
    comparison,
  }: {
    comparison: { bands: { median: number }[]; selected: { y: number }[] };
  }) => (
    <div data-testid="chart">
      {comparison.bands[0]?.median}/{comparison.selected[0]?.y}
    </div>
  ),
}));
vi.mock("../../components/common/data-grid", () => ({
  DataGridWrapper: ({
    rows,
    searchLabel,
    selectedRowId,
    onSelectRow,
    onFilterModelChange,
  }: {
    rows: (typeof system)[];
    searchLabel: string;
    selectedRowId?: string;
    onSelectRow: (row: typeof system) => void;
    onFilterModelChange: (model: GridFilterModel) => void;
  }) => (
    <>
      <span>{searchLabel}</span>
      {rows.map((row) => (
        <button
          key={row.heating_id}
          aria-pressed={selectedRowId === row.heating_id}
          type="button"
          onClick={() => onSelectRow(row)}
        >
          {row.name}
        </button>
      ))}
      <button
        type="button"
        onClick={() =>
          onFilterModelChange({
            items: [{ id: 1, field: "heating_type", operator: "is", value: "radiators" }],
          })
        }
      >
        Apply radiator filter
      </button>
      <button type="button" onClick={() => onFilterModelChange({ items: [] })}>
        Clear filter
      </button>
    </>
  ),
}));

it("loads filtered comparison bands without reloading the selected system", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <HeatingElectricity />
    </QueryClientProvider>,
  );

  fireEvent.click(await screen.findByRole("button", { name: "System A" }));
  await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("10/30"));

  expect(screen.getByText("heatingElectricity.searchSystem")).toBeInTheDocument();
  expect(screen.getByText("Lower bound")).toBeInTheDocument();
  expect(screen.getByText("Own system")).toBeInTheDocument();
  expect(screen.queryByText("Outside")).toBeNull();
  expect(screen.queryByText("Unknown area")).toBeNull();
  const areaIds = ["selected", "owner", "lower"];
  const expectBands = (ids: string[]) =>
    expect(mockRpc).toHaveBeenLastCalledWith(
      "get_heating_electricity_bands",
      expect.objectContaining({ p_system_ids: ids, p_excluded_system_id: "selected" }),
    );
  await waitFor(() => expectBands(areaIds));

  fireEvent.click(screen.getByRole("button", { name: "Apply radiator filter" }));

  await waitFor(() => expectBands(["selected"]), { timeout: 2000 });
  await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("20/30"));

  const checkbox = screen.getByRole("checkbox");
  fireEvent.click(checkbox);
  await waitFor(() => expectBands(["selected", "outside"]));
  expect(screen.getByText("Outside")).toBeInTheDocument();
  expect(screen.getByText("Unknown area")).toBeInTheDocument();
  fireEvent.click(checkbox);
  await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("20/30"));

  fireEvent.click(screen.getByRole("button", { name: "Clear filter" }));
  await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("10/30"), {
    timeout: 2000,
  });
  expect(
    mockRpc.mock.calls.filter(([, args]) => args.p_system_ids.join() === areaIds.join()),
  ).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "heatingElectricity.clearSelection" }));
  await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("10/"));
  expect(screen.getByText("Outside")).toBeInTheDocument();
  expect(screen.getByTestId("chart")).toHaveTextContent("10/");
  expect(mockFrom).toHaveBeenCalledTimes(1);
});

it("returns to the signed-in user's system and its comparison area after reset", async () => {
  mockSession.mockReturnValue({ session: { user: { id: "me" } } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <HeatingElectricity />
    </QueryClientProvider>,
  );
  const own = await screen.findByRole("button", { name: "Own system" });
  expect(own).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByText("Lower bound")).toBeNull();
  fireEvent.click(screen.getByText("System A"));
  expect(own).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByText("Lower bound")).toBeInTheDocument();
  fireEvent.click(screen.getByText("heatingElectricity.clearSelection"));
  await waitFor(() => expect(own).toHaveAttribute("aria-pressed", "true"));
  expect(screen.queryByText("Lower bound")).toBeNull();
  expect(screen.getByText("Outside")).toBeInTheDocument();
});
