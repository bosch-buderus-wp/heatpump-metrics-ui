import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import Home from "../Home";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../lib/supabaseClient", () => ({ supabase: { rpc } }));
vi.mock("../../hooks/useModelFamily", () => ({ useModelFamily: () => ({ family: "cs8800" }) }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  Trans: () => null,
}));

function home() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

it("gets all counts for the selected family once and reuses them on navigation", async () => {
  rpc.mockReturnValue({
    abortSignal: () => ({
      single: async () => ({
        data: { systems: 14, monthly: 0, measurements: 3001 },
        error: null,
      }),
    }),
  });
  const page = home();
  const first = render(page);
  await screen.findByText("3001");
  first.unmount();
  render(page);
  expect(await screen.findByText("3001")).toBeInTheDocument();
  expect(screen.getByText("14")).toBeInTheDocument();
  expect(screen.getByText("0")).toBeInTheDocument();
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(rpc).toHaveBeenCalledWith("get_home_stats", { p_model_family: "cs8800" });
});

it("distinguishes a failed count from an empty family", async () => {
  rpc.mockReturnValue({
    abortSignal: () => ({
      single: async () => ({
        data: null,
        error: new Error("offline"),
      }),
    }),
  });
  render(home());
  expect(await screen.findAllByText("-")).toHaveLength(3);
});
