import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useGridView } from "../../components/common/data-grid/GridViewToggle";
import { useSystemGrid } from "../useSystemGrid";

const auth = vi.hoisted(() => ({ userId: "me" as string | null }));
vi.mock("../../components/common/layout/Layout", () => ({
  useSession: () => ({ session: auth.userId ? { user: { id: auth.userId } } : null }),
}));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("../useSystemsWithLocation", () => ({
  useSystemsWithLocation: () => ({
    data: [
      { heating_id: "mine", user_id: "me" },
      { heating_id: "other", user_id: "someone" },
      { heating_id: "unknown", user_id: null },
    ],
  }),
}));
function Grid() {
  const { gridProps } = useSystemGrid();
  const { mine, toggle } = useGridView(true);
  return (
    <>
      {toggle}
      <output>{mine ? "mine" : "public"}</output>
      <span data-testid="columns">{gridProps.columns.map((c) => c.field).join(",")}</span>
    </>
  );
}
it("offers an owner view instead of a row action and hides it on sign-out", () => {
  const view = render(<Grid />);
  expect(screen.getByTestId("columns")).not.toHaveTextContent("measurements");
  fireEvent.click(screen.getByRole("button", { name: "nav.myMeasurements" }));
  expect(screen.getByRole("status")).toHaveTextContent("mine");
  auth.userId = null;
  view.rerender(<Grid />);
  expect(screen.queryByRole("button", { name: "nav.myMeasurements" })).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("public");
});
