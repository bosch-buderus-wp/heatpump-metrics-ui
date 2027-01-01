import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HeatingLoad from "../HeatingLoad";

const fixture = vi.hoisted(() => ({
  userId: null as string | null,
  calls: [] as string[],
  systems: [
    {
      heating_id: "a",
      name: "Alpha",
      user_id: "owner",
      design_outdoor_temp_c: -12,
      heating_load_kw: 8,
    },
    {
      heating_id: "b",
      name: "Beta",
      user_id: "other",
      design_outdoor_temp_c: null,
      heating_load_kw: null,
    },
  ],
}));

vi.mock("../../hooks/useModelFamily", () => ({ useModelFamily: () => ({ family: "test" }) }));
vi.mock("../../components/common/layout/Layout", () => ({
  useSession: () => ({ session: fixture.userId ? { user: { id: fixture.userId } } : null }),
}));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: {
    from: () => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        range: () => Promise.resolve({ data: fixture.systems, error: null }),
      };
      return builder;
    },
    rpc: (name: string, args: { p_model_family: string; p_system_id: string }) => ({
      abortSignal: () => {
        fixture.calls.push([name, args.p_model_family, args.p_system_id].join("/"));
        return Promise.resolve({ data: { points: Array(1001) }, error: null });
      },
    }),
  },
}));
vi.mock("../../components/common/charts/HeatingLoadChart", () => ({
  HeatingLoadChart: ({
    systemName,
    analysis,
  }: {
    systemName: string;
    analysis?: { points: unknown[] };
  }) => (
    <div data-testid="chart">
      {systemName}: {analysis?.points.length}
    </div>
  ),
}));
vi.mock("../../components/common/data-grid", () => ({
  DataGridWrapper: ({
    rows,
    onSelectRow,
  }: {
    rows: typeof fixture.systems;
    onSelectRow: (row: (typeof fixture.systems)[number]) => void;
  }) => (
    <div>
      {rows.map((row) => (
        <button key={row.heating_id} type="button" onClick={() => onSelectRow(row)}>
          {row.name}
        </button>
      ))}
    </div>
  ),
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HeatingLoad />
    </QueryClientProvider>,
  );
}

describe("HeatingLoad page", () => {
  beforeEach(() => {
    fixture.calls = [];
    fixture.userId = null;
  });

  it("waits for a selection and requests one analysis per selected system", async () => {
    renderPage();
    await screen.findByRole("button", { name: "Beta" });
    expect(fixture.calls).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Beta" }));
    await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("Beta: 1001"));
    expect(fixture.calls).toEqual(["calculate_heating_load/test/b"]);
  });

  it("selects the user's own system by default and lets them choose another", async () => {
    fixture.userId = "owner";
    renderPage();
    await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("Alpha: 1001"));
    fireEvent.click(screen.getByRole("button", { name: "Beta" }));
    await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("Beta: 1001"));
    fireEvent.click(screen.getByRole("button", { name: "Alpha" }));
    await waitFor(() => expect(screen.getByTestId("chart")).toHaveTextContent("Alpha: 1001"));
    expect(fixture.calls).toEqual([
      "calculate_heating_load/test/a",
      "calculate_heating_load/test/b",
    ]);
  });
});
