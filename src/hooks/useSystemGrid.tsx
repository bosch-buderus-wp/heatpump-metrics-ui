import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { createFilterValueResolver } from "../lib/filterValueResolver";
import { getBaseSystemColumns } from "../lib/tableHelpers";
import { useComparisonMode } from "./useComparisonMode";
import { type SystemRow, useSystemsWithLocation } from "./useSystemsWithLocation";

export function useSystemGrid() {
  const { t } = useTranslation();
  const systems = useSystemsWithLocation();
  const columns = useMemo(() => getBaseSystemColumns(t), [t]);
  const resolve = useMemo(() => createFilterValueResolver<SystemRow>(columns), [columns]);
  const comparison = useComparisonMode(systems.data, resolve);
  const activeSystems =
    comparison.comparisonGroupsForChart?.[comparison.dataGridComparisonProps.activeGroup - 1]
      ?.data ?? comparison.filteredDataForChart;
  return {
    systems,
    activeSystems,
    comparison,
    gridProps: {
      columns,
      getRowId: (row: SystemRow) => row.heating_id,
      columnVisibilityModel: {
        user_id: false,
        sw_idu: false,
        sw_odu: false,
        used_for_heating: false,
        used_for_dhw: false,
        used_for_cooling: false,
      },
      ...comparison.dataGridComparisonProps,
    },
  };
}
