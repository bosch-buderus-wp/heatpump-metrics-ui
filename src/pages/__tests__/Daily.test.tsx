import type { GridFilterModel } from "@mui/x-data-grid";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import Daily from "../Daily";
import Monthly from "../Monthly";

const rpc = vi.hoisted(() =>
  vi.fn((_name: string, args: { p_system_ids: string[]; p_distribution: boolean }) => ({
    abortSignal: async () => ({
      data: args.p_distribution ? [{ heating_id: args.p_system_ids[0] }] : [{ hour: "0", az: 4 }],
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
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("../../components/common/charts", () => ({
  AzBarChart: ({ data, comparisonGroups }: { data: unknown[]; comparisonGroups?: unknown[] }) => (
    <span>{comparisonGroups?.length ?? data.length} bars</span>
  ),
  HistogramChart: ({ data }: { data: { heating_id: string }[] }) => (
    <span>Histogram {data[0]?.heating_id}</span>
  ),
}));
vi.mock("../../components/common/data-grid", () => ({
  DataGridWrapper: ({
    toolbarStart,
    rows,
    onUpdateFilterGroup,
    onSetActiveGroup,
  }: {
    toolbarStart: React.ReactNode;
    rows: unknown[];
    onUpdateFilterGroup?: (group: number, model: GridFilterModel) => void;
    onSetActiveGroup: (group: number) => void;
  }) => (
    <>
      {toolbarStart}
      {onUpdateFilterGroup ? (
        <button
          type="button"
          onClick={() => {
            onUpdateFilterGroup(2, {
              items: [{ field: "name", operator: "equals", value: "Beta" }],
            });
            onSetActiveGroup(2);
          }}
        >
          {rows.length} systems
        </button>
      ) : (
        <output>{JSON.stringify(rows)}</output>
      )}
    </>
  ),
}));
it("loads chart aggregates only, compares filtered IDs and uses the active group for the histogram", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Daily />
    </QueryClientProvider>,
  );
  await screen.findByText("1 bars");
  expect(rpc).toHaveBeenCalledWith(
    "get_daily_chart",
    expect.objectContaining({ p_system_ids: ["a", "b"], p_distribution: false }),
  );
  fireEvent.click(screen.getByText("2 systems"));
  await screen.findByText("2 bars");
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith(
      "get_daily_chart",
      expect.objectContaining({ p_system_ids: ["b"], p_distribution: false }),
    ),
  );
  const requests = rpc.mock.calls.length;
  fireEvent.click(screen.getByText("nav.measurements"));
  await waitFor(() =>
    expect(JSON.parse(screen.getByRole("status").textContent ?? "[]")).toEqual([
      expect.objectContaining({ hour: 0, az: 4, group: "Filter 1" }),
      expect.objectContaining({ hour: 0, az: 4, group: "Filter 2" }),
    ]),
  );
  fireEvent.click(screen.getByText("nav.systems"));
  expect(rpc.mock.calls).toHaveLength(requests);
  fireEvent.click(screen.getByText("charts.distribution"));
  await screen.findByText("Histogram b");
  expect(rpc).toHaveBeenLastCalledWith(
    "get_daily_chart",
    expect.objectContaining({ p_system_ids: ["b"], p_distribution: true }),
  );
});

it("requests daily aggregates for the chosen calendar month", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Monthly />
    </QueryClientProvider>,
  );
  const [month, year] = screen.getAllByRole("combobox");
  fireEvent.change(year, { target: { value: "2025" } });
  fireEvent.change(month, { target: { value: "2" } });
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith(
      "get_period_chart",
      expect.objectContaining({
        p_month: 2,
        p_year: 2025,
        p_distribution: false,
        p_complete_only: false,
      }),
    ),
  );
  fireEvent.click(screen.getByText("charts.distribution"));
  await screen.findByText("Histogram a");
  expect(rpc).toHaveBeenLastCalledWith(
    "get_period_chart",
    expect.objectContaining({ p_distribution: true, p_month: 2, p_year: 2025 }),
  );
});
