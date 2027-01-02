import type { GridFilterModel } from "@mui/x-data-grid";
import { useMemo } from "react";
import { CHART_COLORS } from "../lib/chartTheme";
import { countActiveFilterItems } from "../lib/filterModelUtils";
import { useChartFilters } from "./useChartSettings";

export interface ComparisonGroup {
  id: 1 | 2;
  name: string;
  color: string;
  filterModel: GridFilterModel;
}

export interface UseComparisonFiltersReturn {
  // Filter models
  filterGroup1: GridFilterModel;
  filterGroup2: GridFilterModel;

  // Active group in DataGrid
  activeGroup: 1 | 2;
  setActiveGroup: (group: 1 | 2) => void;

  // Comparison mode (auto-detected)
  comparisonMode: boolean;

  // Update filters
  updateFilterGroup1: (model: GridFilterModel) => void;
  updateFilterGroup2: (model: GridFilterModel) => void;

  // Get the active filter model for DataGrid
  activeFilterModel: GridFilterModel;

  // Helper to apply filters to data
  getComparisonGroups: () => ComparisonGroup[];

  // Clear a filter group
  clearFilterGroup2: () => void;
}

export function useComparisonFilters(): UseComparisonFiltersReturn {
  const {
    group1: [filterGroup1, setFilterGroup1],
    group2: [filterGroup2, setFilterGroup2],
    active: [activeGroup, setActiveGroup],
  } = useChartFilters();

  // Auto-detect comparison mode: active when group 2 has filters
  const comparisonMode = useMemo(() => {
    return countActiveFilterItems(filterGroup2) > 0;
  }, [filterGroup2]);

  // Get the active filter model based on current active group
  const activeFilterModel = useMemo(() => {
    return activeGroup === 1 ? filterGroup1 : filterGroup2;
  }, [activeGroup, filterGroup1, filterGroup2]);

  // Get comparison groups for chart rendering
  const getComparisonGroups = (): ComparisonGroup[] => {
    const groups: ComparisonGroup[] = [
      {
        id: 1,
        name: "Filter 1",
        color: CHART_COLORS.group1,
        filterModel: filterGroup1,
      },
    ];

    if (comparisonMode) {
      groups.push({
        id: 2,
        name: "Filter 2",
        color: CHART_COLORS.group2,
        filterModel: filterGroup2,
      });
    }

    return groups;
  };

  // Clear filter group 2 (exits comparison mode)
  const clearFilterGroup2 = () => {
    setFilterGroup2({ items: [] });
    setActiveGroup(1);
  };

  return {
    filterGroup1,
    filterGroup2,
    activeGroup,
    setActiveGroup,
    comparisonMode,
    updateFilterGroup1: setFilterGroup1,
    updateFilterGroup2: setFilterGroup2,
    activeFilterModel,
    getComparisonGroups,
    clearFilterGroup2,
  };
}
