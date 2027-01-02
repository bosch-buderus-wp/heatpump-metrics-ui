import DeleteIcon from "@mui/icons-material/Delete";
import { IconButton } from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { DataGrid, type GridColDef, type GridFilterModel, useGridApiRef } from "@mui/x-data-grid";
import { deDE } from "@mui/x-data-grid/locales";
import { type ReactNode, useEffect, useMemo } from "react";
import { useDataGridFilter } from "../../../hooks/useDataGridFilter";
import { applyGridFilterModel, countActiveFilterItems } from "../../../lib/filterModelUtils";
import { createFilterValueResolver } from "../../../lib/filterValueResolver";
import { useSession } from "../layout/Layout";
import { DataGridToolbar } from "./DataGridToolbar";

interface DataGridWrapperProps<T = Record<string, unknown>> {
  toolbarStart?: ReactNode;
  rows: T[];
  columns: GridColDef[];
  loading?: boolean;
  getRowId: (row: T) => string | number;
  columnVisibilityModel?: Record<string, boolean>;
  onFilterChange?: (filteredData: T[]) => void;
  // Comparison mode props
  comparisonMode?: boolean;
  comparisonFilterModel?: GridFilterModel;
  activeGroup?: 1 | 2;
  activeFilterModel?: GridFilterModel;
  filterGroup1Count?: number;
  filterGroup2Count?: number;
  onFilterModelChange?: (model: GridFilterModel) => void;
  onUpdateFilterGroup?: (group: 1 | 2, model: GridFilterModel) => void;
  onSetActiveGroup?: (group: 1 | 2) => void;
  onClearFilterGroup2?: () => void;
  // Delete action props
  onDeleteRow?: (rowId: string | number) => void;
  deleteDisabled?: boolean;
  selectedRowId?: string | null;
  searchLabel?: string;
  onSelectRow?: (row: T) => void;
}

export function DataGridWrapper<T = Record<string, unknown>>({
  toolbarStart,
  rows,
  columns,
  loading = false,
  getRowId,
  columnVisibilityModel,
  onFilterChange,
  comparisonMode = false,
  comparisonFilterModel,
  activeGroup = 1,
  activeFilterModel,
  filterGroup1Count = 0,
  filterGroup2Count = 0,
  onFilterModelChange: onFilterModelChangeFromProps,
  onUpdateFilterGroup,
  onSetActiveGroup,
  onClearFilterGroup2,
  onDeleteRow,
  deleteDisabled = false,
  selectedRowId,
  searchLabel,
  onSelectRow,
}: DataGridWrapperProps<T>) {
  const { session } = useSession();
  const apiRef = useGridApiRef();

  // Add delete action column if onDeleteRow is provided and user is logged in
  const columnsWithActions = useMemo(() => {
    if (!onDeleteRow || !session) {
      return columns;
    }

    const deleteColumn: GridColDef = {
      field: "actions",
      headerName: "",
      width: 50,
      sortable: false,
      filterable: false,
      hideable: false,
      disableColumnMenu: true,
      renderCell: (params) => {
        // Only show delete button if the row belongs to the logged-in user
        const rowUserId = (params.row as { user_id?: string }).user_id;
        const currentUserId = session?.user?.id;

        if (!rowUserId || !currentUserId || rowUserId !== currentUserId) {
          return null;
        }

        return (
          <IconButton
            size="small"
            onClick={() => onDeleteRow(params.id)}
            disabled={deleteDisabled}
            aria-label="delete"
            sx={{
              padding: "4px",
              "&:hover": {
                color: "error.main",
              },
            }}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        );
      },
    };

    return [...columns, deleteColumn];
  }, [columns, onDeleteRow, session, deleteDisabled]);

  const currentFilterModel = activeFilterModel ?? { items: [] };
  const resolveFilterValue = useMemo(
    () => createFilterValueResolver<T & Record<string, unknown>>(columnsWithActions),
    [columnsWithActions],
  );
  const filteredRows = useMemo(
    () =>
      applyGridFilterModel(
        rows as Array<T & Record<string, unknown>>,
        currentFilterModel,
        resolveFilterValue,
      ) as T[],
    [rows, currentFilterModel, resolveFilterValue],
  );

  // Use custom hook to handle DataGrid filtering
  const [filteredData, handleFilterModelChange] = useDataGridFilter(
    // biome-ignore lint/suspicious/noExplicitAny: MUI type incompatibility between RefObject and MutableRefObject
    apiRef as any,
    filteredRows,
    getRowId,
  );

  // Track row identity plus values consumed by charts. Search changes the IDs;
  // analysis modes such as "COP without system consumption" keep the IDs but
  // change energy and COP values.
  const filteredDataKey = useMemo(() => {
    return JSON.stringify(
      filteredData.map((row) => {
        const chartRow = row as Record<string, unknown>;
        return [
          getRowId(row),
          chartRow.name,
          chartRow.az,
          chartRow.az_heating,
          chartRow.thermal_energy_kwh,
          chartRow.electrical_energy_kwh,
          chartRow.thermal_energy_heating_kwh,
          chartRow.electrical_energy_heating_kwh,
          chartRow.outdoor_temperature_c,
          chartRow.flow_temperature_c,
        ];
      }),
    );
  }, [filteredData, getRowId]);

  // Avoid depending on complete row-array references here: parents derive rows
  // from this callback, which would create a feedback loop.
  useEffect(() => {
    if (onFilterChange) {
      onFilterChange(filteredData);
    }
  }, [filteredDataKey]);

  // Store the complete custom filter model outside MUI's single-filter community implementation.
  const handleFilterChange = (model: GridFilterModel) => {
    handleFilterModelChange(model);
    onFilterModelChangeFromProps?.(model);
  };

  // Handle filter group button clicks
  const handleFilterGroup1Click = () => {
    onSetActiveGroup?.(1);
  };

  const handleFilterGroup2Click = () => {
    onSetActiveGroup?.(2);
  };

  const theme = createTheme(
    {
      palette: {
        primary: { main: "#0d9488" },
      },
      shape: {
        borderRadius: 12,
      },
    },
    deDE,
  );

  return (
    <div className="data-grid-container">
      <ThemeProvider theme={theme}>
        <DataGrid
          apiRef={apiRef}
          rowHeight={20}
          rows={filteredRows}
          columns={columnsWithActions}
          loading={loading}
          getRowId={getRowId}
          initialState={{
            columns: {
              columnVisibilityModel: columnVisibilityModel || {},
            },
          }}
          disableColumnFilter
          filterModel={
            activeFilterModel && onFilterModelChangeFromProps
              ? { items: [], quickFilterValues: currentFilterModel.quickFilterValues ?? [] }
              : undefined
          }
          onFilterModelChange={(model) =>
            handleFilterChange({
              ...currentFilterModel,
              quickFilterValues: model.quickFilterValues,
            })
          }
          pageSizeOptions={[10, 25, 50, 100]}
          disableRowSelectionOnClick={!onSelectRow}
          {...(onSelectRow
            ? {
                rowSelectionModel: {
                  type: "include" as const,
                  ids: new Set(selectedRowId ? [selectedRowId] : []),
                },
                onRowSelectionModelChange: (model) => {
                  const selectedId = model.type === "include" ? [...model.ids][0] : undefined;
                  const row = rows.find((item) => getRowId(item) === selectedId);
                  if (row) onSelectRow(row);
                },
              }
            : {})}
          showCellVerticalBorder
          showColumnVerticalBorder
          showToolbar
          slots={{
            // biome-ignore lint/suspicious/noExplicitAny: MUI DataGrid toolbar type doesn't match our custom component
            toolbar: DataGridToolbar as any,
          }}
          slotProps={{
            toolbar: {
              toolbarStart,
              searchLabel,
              userId:
                comparisonFilterModel || columns.some((column) => column.field === "user_id")
                  ? session?.user?.id
                  : undefined,
              comparisonMode,
              activeGroup,
              filterGroup1Count:
                filterGroup1Count ||
                (activeGroup === 1 ? countActiveFilterItems(currentFilterModel) : 0),
              filterGroup2Count:
                filterGroup2Count ||
                (activeGroup === 2 ? countActiveFilterItems(currentFilterModel) : 0),
              onFilterGroup1Click: handleFilterGroup1Click,
              onFilterGroup2Click: onSetActiveGroup ? handleFilterGroup2Click : undefined,
              onClearFilterGroup2,
              columns: columnsWithActions,
              comparisonFilterModel,
              onComparisonFilterChange: (model: GridFilterModel) => {
                onUpdateFilterGroup?.(2, model);
                onSetActiveGroup?.(countActiveFilterItems(model) ? 2 : 1);
              },
              filterModel: currentFilterModel,
              onFilterModelChange: handleFilterChange,
              // biome-ignore lint/suspicious/noExplicitAny: Custom comparison props not in MUI's type definition
            } as any,
          }}
          sx={{ border: "none" }}
        />
      </ThemeProvider>
    </div>
  );
}
