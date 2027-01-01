import TableRowsOutlinedIcon from "@mui/icons-material/TableRowsOutlined";
import { IconButton, Tooltip } from "@mui/material";
import type { GridColDef } from "@mui/x-data-grid";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSession } from "../components/common/layout/Layout";
import { createFilterValueResolver } from "../lib/filterValueResolver";
import { getBaseSystemColumns } from "../lib/tableHelpers";
import { useComparisonMode } from "./useComparisonMode";
import { type SystemRow, useSystemsWithLocation } from "./useSystemsWithLocation";

export function useSystemGrid(disabled = false) {
  const { t } = useTranslation();
  const userId = useSession().session?.user.id;
  const [selectedId, setSelectedId] = useState<string>();
  const systems = useSystemsWithLocation();
  const selected =
    !disabled && userId && selectedId
      ? systems.data?.find((row) => row.heating_id === selectedId && row.user_id === userId)
      : undefined;
  const columns = useMemo<GridColDef[]>(() => {
    const base: GridColDef[] = getBaseSystemColumns(t);
    if (!userId) return base;
    const label = t("nav.measurements");
    return [
      ...base,
      {
        field: "measurements",
        headerName: "",
        description: label,
        width: 52,
        sortable: false,
        filterable: false,
        hideable: false,
        disableColumnMenu: true,
        renderCell: ({ row, tabIndex }) =>
          row.user_id === userId && row.heating_id ? (
            <Tooltip title={label}>
              <IconButton
                size="small"
                aria-label={label}
                tabIndex={tabIndex}
                disabled={disabled}
                onClick={() => setSelectedId(row.heating_id)}
              >
                <TableRowsOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null,
      },
    ];
  }, [t, disabled, userId]);
  const resolve = useMemo(() => createFilterValueResolver<SystemRow>(columns), [columns]);
  const comparison = useComparisonMode(systems.data, resolve);
  const activeSystems =
    comparison.comparisonGroupsForChart?.[comparison.dataGridComparisonProps.activeGroup - 1]
      ?.data ?? comparison.filteredDataForChart;
  return {
    systems,
    selected,
    close: () => setSelectedId(undefined),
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
