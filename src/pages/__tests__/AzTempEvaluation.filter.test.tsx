import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AzTempEvaluation from "../AzTempEvaluation";

const mockRpc = vi.hoisted(() =>
  vi.fn((_name: string, args: { p_system_ids: string[] }) => ({
    abortSignal: async () => ({
      data: ["system-1", "system-2", "system-1"]
        .filter((id) => args.p_system_ids.includes(id))
        .map((heating_id, i) => ({
          heating_id,
          date: `2025-01-0${i + 1}`,
          user_id: "user-123",
          thermal_energy_kwh: 12,
          electrical_energy_kwh: 3,
          thermal_energy_heating_kwh: 10,
          electrical_energy_heating_kwh: 2,
          outdoor_temperature_c: 5,
          flow_temperature_c: 30,
        })),
      error: null,
    }),
  })),
);
vi.mock("../../lib/supabaseClient", () => ({ supabase: { rpc: mockRpc } }));
vi.mock("../../components/common/layout", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../components/common/layout")>()),
  useSession: () => ({ session: { user: { id: "user-123" } } }),
}));
vi.mock("../../hooks/useSystemsWithLocation", () => ({
  useSystemsWithLocation: () => ({
    data: [
      { heating_id: "system-1", name: "Alpha" },
      { heating_id: "system-2", name: "Beta" },
      { heating_id: "system-3", name: "Gamma" },
      { heating_id: "system-4", name: "Delta" },
    ],
  }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "azTempEvaluation.title": "Temperature Evaluation",
        "azTempEvaluation.info": "Analysis of COP vs Temperature",
        "common.azTotal": "COP (total)",
        "common.azHeating": "COP (heating)",
        "common.outdoorTemperature": "Outdoor Temperature",
        "common.flowTemperature": "Flow Temperature",
        "charts.temperatureDelta": "Temperature Delta",
        "charts.noData": "No data available",
      };
      return translations[key] || key;
    },
    i18n: {
      language: "en",
    },
  }),
}));

vi.mock("../../components/common/charts", () => ({
  AzScatterChart: ({ data }: { data: unknown[] }) => (
    <div data-testid="scatter-chart">Chart with {data.length} points</div>
  ),
}));

vi.mock("../../components/common/data-grid", () => ({
  DataGridWrapper: ({
    toolbarStart,
    rows,
    activeFilterModel,
    onFilterModelChange,
  }: {
    toolbarStart: React.ReactNode;
    rows: unknown[];
    activeFilterModel?: { items?: Array<{ field: string; operator: string; value?: unknown }> };
    onFilterModelChange?: (model: {
      items: Array<{ field: string; operator: string; value?: unknown }>;
    }) => void;
  }) => (
    <div className="MuiDataGrid-root" data-testid="data-grid">
      {toolbarStart}
      <div>DataGrid with {rows.length} rows</div>
      <div data-testid="active-filter-count">{activeFilterModel?.items?.length ?? 0}</div>
      <button
        type="button"
        onClick={() =>
          onFilterModelChange?.({
            items: [{ field: "name", operator: "equals", value: "Beta" }],
          })
        }
      >
        Apply Filter
      </button>
    </div>
  ),
}));

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

describe("AzTempEvaluation Filter Functionality", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    mockRpc.mockClear();
    queryClient = createTestQueryClient();
  });

  it("renders the page with RPC-backed chart data", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AzTempEvaluation />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Chart with 3 points")).toBeInTheDocument();
    });

    expect(screen.getByText("DataGrid with 4 rows")).toBeInTheDocument();
  });

  it("samples only matching systems after a local filter change", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AzTempEvaluation />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(mockRpc).toHaveBeenCalledTimes(1);
    });

    expect(mockRpc).toHaveBeenLastCalledWith(
      "sample_daily_values_by_system_ids",
      expect.objectContaining({
        p_max_rows: 1000,
        p_outdoor_temperature_bin_width_k: 2,
        p_current_user_id: "user-123",
        p_system_ids: ["system-1", "system-2", "system-3", "system-4"],
      }),
    );

    fireEvent.click(screen.getByText("Apply Filter"));

    await waitFor(() => {
      expect(mockRpc).toHaveBeenCalledTimes(2);
    });

    expect(mockRpc).toHaveBeenLastCalledWith(
      "sample_daily_values_by_system_ids",
      expect.objectContaining({
        p_system_ids: ["system-2"],
      }),
    );
    expect(await screen.findByText("Chart with 1 points")).toBeInTheDocument();
    fireEvent.click(screen.getByText("nav.measurements"));
    expect(screen.getByText("DataGrid with 1 rows")).toBeInTheDocument();
    fireEvent.click(screen.getByText("nav.systems"));
    expect(screen.getByTestId("active-filter-count")).toHaveTextContent("1");
    expect(mockRpc).toHaveBeenCalledTimes(2);
  });
});
