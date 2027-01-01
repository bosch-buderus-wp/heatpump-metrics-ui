import type { GridRenderCellParams } from "@mui/x-data-grid";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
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
  const { gridProps, systems, selected } = useSystemGrid();
  const column = gridProps.columns[gridProps.columns.length - 1];
  return (
    <>
      {column.field === "measurements" &&
        systems.data?.map((row) => (
          <div key={row.heating_id} data-testid={row.heating_id}>
            {column.renderCell?.({ row, tabIndex: 0 } as GridRenderCellParams)}
          </div>
        ))}
      <output>{selected?.heating_id}</output>
    </>
  );
}
it("shows the last-column icon only on owned rows and closes details after sign-out", () => {
  const view = render(<Grid />);
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByTestId("other")).toBeEmptyDOMElement();
  expect(screen.getByTestId("unknown")).toBeEmptyDOMElement();
  fireEvent.click(screen.getByRole("button", { name: "nav.measurements" }));
  expect(screen.getByRole("status")).toHaveTextContent("mine");
  auth.userId = null;
  view.rerender(<Grid />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});
