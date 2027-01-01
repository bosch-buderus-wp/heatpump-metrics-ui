import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HeatingLoadChart } from "../HeatingLoadChart";

const locale = vi.hoisted(() => ({ language: "de" }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: locale,
    t: (key: string, values?: { start?: string; end?: string }) =>
      key === "heatingLoad.dataSummary" ? `${values?.start} – ${values?.end}` : key,
  }),
}));

vi.mock("@nivo/scatterplot", () => ({
  ResponsiveScatterPlot: ({
    tooltip: Tooltip,
  }: {
    tooltip: React.ComponentType<{
      node: { serieId: string; data: { x: number; y: number; date: string } };
    }>;
  }) => <Tooltip node={{ serieId: "point", data: { x: 0, y: 2, date: "2026-01-02" } }} />,
}));

const analysis = {
  points: [
    { date: "2026-01-02", x: 1, y: 1 },
    { date: "2026-02-03", x: 2, y: 1 },
  ],
  startDate: "2026-01-02",
  endDate: "2026-02-03",
  minTemperature: 1,
  maxTemperature: 2,
  regression: null,
  estimate: null,
  extrapolation: null,
};

describe("HeatingLoadChart dates", () => {
  it("formats the period and tooltip in the selected language", () => {
    locale.language = "de";
    const { rerender } = render(
      <HeatingLoadChart
        analysis={analysis}
        systemName="Haus"
        designTemperature={null}
        declaredLoad={null}
        isLoading={false}
      />,
    );
    expect(screen.getByText("02.01.2026 – 03.02.2026")).toBeInTheDocument();
    expect(screen.getByText("02.01.2026")).toBeInTheDocument();

    locale.language = "en";
    rerender(
      <HeatingLoadChart
        analysis={analysis}
        systemName="Haus"
        designTemperature={null}
        declaredLoad={null}
        isLoading={false}
      />,
    );
    expect(screen.getByText("01/02/2026 – 02/03/2026")).toBeInTheDocument();
    expect(screen.getByText("01/02/2026")).toBeInTheDocument();
  });
});
