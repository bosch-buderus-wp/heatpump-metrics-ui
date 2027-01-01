import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import Yearly from "../Yearly";

const rpc = vi.hoisted(() =>
  vi.fn((_name: string, args: { p_complete_only: boolean; p_distribution: boolean }) => ({
    abortSignal: async () => ({
      data: args.p_distribution
        ? args.p_complete_only
          ? [{ heating_id: "complete" }]
          : [{ heating_id: "complete" }, { heating_id: "partial" }]
        : [{ month: "1", az: 4 }],
      error: null,
    }),
  })),
);
vi.mock("../../lib/supabaseClient", () => ({ supabase: { rpc } }));
vi.mock("../../hooks/useSystemsWithLocation", () => ({
  useSystemsWithLocation: () => ({ data: [{ heating_id: "complete" }, { heating_id: "partial" }] }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../../components/common/layout", () => ({
  PageLayout: ({
    chartControls,
    chart,
    children,
  }: {
    chartControls: ReactNode;
    chart: ReactNode;
    children: ReactNode;
  }) => (
    <>
      {chartControls}
      {chart}
      {children}
    </>
  ),
  ChartUtilityFrame: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("../../components/common/charts", () => ({
  AzBarChart: () => null,
  HistogramChart: () => null,
}));
vi.mock("../../components/common/data-grid", () => ({
  DataGridWrapper: ({ rows }: { rows: unknown[] }) => <div data-testid="rows">{rows.length}</div>,
}));

function renderYearly() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Yearly />
    </QueryClientProvider>,
  );
}

describe("Yearly view switches", () => {
  it("requests only complete systems for annual distributions", async () => {
    renderYearly();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "2025" } });
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith(
        "get_period_chart",
        expect.objectContaining({
          p_year: 2025,
          p_month: null,
          p_complete_only: false,
          p_distribution: false,
        }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "charts.distribution" }));
    await waitFor(() => expect(screen.getByTestId("rows")).toHaveTextContent(/^1$/));
    expect(rpc).toHaveBeenLastCalledWith(
      "get_period_chart",
      expect.objectContaining({
        p_year: 2025,
        p_month: null,
        p_complete_only: true,
        p_distribution: true,
        p_system_ids: ["complete", "partial"],
      }),
    );
  });
  it("uses complete systems by default in distribution and all systems in time series", async () => {
    renderYearly();
    await waitFor(() => expect(screen.getByTestId("rows")).toHaveTextContent("2"));
    expect(
      screen.queryByRole("checkbox", { name: "charts.completeDataOnly" }),
    ).not.toBeInTheDocument();
    for (let i = 0; i < 3; i++) {
      fireEvent.click(screen.getByRole("button", { name: "charts.distribution" }));
      await waitFor(() => expect(screen.getByTestId("rows")).toHaveTextContent("1"));
      expect(screen.getByRole("checkbox", { name: "charts.completeDataOnly" })).toBeChecked();
      fireEvent.click(screen.getByRole("button", { name: "charts.timeSeries" }));
      expect(screen.getByTestId("rows")).toHaveTextContent("2");
      expect(
        screen.queryByRole("checkbox", { name: "charts.completeDataOnly" }),
      ).not.toBeInTheDocument();
    }
  });

  it("allows incomplete distribution data explicitly, but restores the default on re-entry", async () => {
    renderYearly();
    await waitFor(() => expect(screen.getByTestId("rows")).toHaveTextContent("2"));
    fireEvent.click(screen.getByRole("button", { name: "charts.distribution" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "charts.completeDataOnly" }));
    expect(screen.getByTestId("rows")).toHaveTextContent("2");
    fireEvent.click(screen.getByRole("button", { name: "charts.distribution" }));
    expect(screen.getByRole("checkbox", { name: "charts.completeDataOnly" })).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "charts.timeSeries" }));
    expect(screen.getByTestId("rows")).toHaveTextContent("2");
    fireEvent.click(screen.getByRole("button", { name: "charts.distribution" }));
    expect(screen.getByRole("checkbox", { name: "charts.completeDataOnly" })).toBeChecked();
    await waitFor(() => expect(screen.getByTestId("rows")).toHaveTextContent("1"));
  });
});
