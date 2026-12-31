import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DataGridWrapper } from "../DataGridWrapper";

vi.mock("../../layout/Layout", () => ({
  useSession: () => ({ session: { user: { id: "me" } } }),
}));

it("toggles my systems in group 2 while group 1 is active", () => {
  const update = vi.fn();
  const select = vi.fn();
  const criterion = { field: "name", operator: "contains", value: "Alpha" };
  const props = {
    rows: [{ id: "1" }],
    columns: [{ field: "id" }],
    getRowId: (row: { id: string }) => row.id,
    onUpdateFilterGroup: update,
    onSetActiveGroup: select,
  };
  const { rerender } = render(
    <DataGridWrapper {...props} comparisonFilterModel={{ items: [criterion] }} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "toolbar.compareMySystems" }));
  const mine = { id: "user-2", field: "user_id", operator: "equals", value: "me" };
  expect(update).toHaveBeenCalledWith(2, { items: [criterion, mine] });
  expect(select).toHaveBeenCalledWith(2);
  rerender(<DataGridWrapper {...props} comparisonFilterModel={{ items: [criterion, mine] }} />);
  fireEvent.click(screen.getByRole("button", { name: "toolbar.removeMySystemsFilter" }));
  expect(update).toHaveBeenLastCalledWith(2, { items: [criterion] });
});
