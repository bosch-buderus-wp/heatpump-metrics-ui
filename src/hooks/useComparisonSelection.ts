import { useModelFamily } from "./useModelFamily";
import { useSystemGrid } from "./useSystemGrid";
import { useSystemSelection } from "./useSystemSelection";

export function useComparisonSelection() {
  const grid = useSystemGrid();
  const { family } = useModelFamily();
  return { ...grid, family, ...useSystemSelection(grid.activeSystems) };
}
