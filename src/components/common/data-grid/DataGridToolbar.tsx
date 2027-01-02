import CancelIcon from "@mui/icons-material/Cancel";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import FilterListIcon from "@mui/icons-material/FilterList";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import ViewColumnIcon from "@mui/icons-material/ViewColumn";
import {
  Badge,
  Box,
  Divider,
  InputAdornment,
  Menu,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import {
  ColumnsPanelTrigger,
  ExportCsv,
  ExportPrint,
  type GridColDef,
  type GridFilterModel,
  QuickFilter,
  QuickFilterClear,
  QuickFilterControl,
  QuickFilterTrigger,
  Toolbar,
  ToolbarButton,
} from "@mui/x-data-grid";
import { type MouseEvent, type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { CHART_COLORS } from "../../../lib/chartTheme";
import { MultiFilterPanel } from "./MultiFilterPanel";

interface DataGridToolbarInternalProps {
  toolbarStart?: ReactNode;
  searchLabel?: string;
  userId?: string | null;
  // Comparison mode props
  comparisonMode?: boolean;
  comparisonFilterModel?: GridFilterModel;
  activeGroup?: 1 | 2;
  filterGroup1Count?: number;
  filterGroup2Count?: number;
  onFilterGroup1Click?: () => void;
  onFilterGroup2Click?: () => void;
  onClearFilterGroup2?: () => void;
  columns?: GridColDef[];
  onComparisonFilterChange?: (model: GridFilterModel) => void;
  filterModel?: GridFilterModel;
  onFilterModelChange?: (model: GridFilterModel) => void;
}

type OwnerState = {
  expanded: boolean;
};

const StyledQuickFilter = styled(QuickFilter)({
  display: "grid",
  alignItems: "center",
});

const StyledToolbarButton = styled(ToolbarButton)<{ ownerState: OwnerState }>(
  ({ theme, ownerState }) => ({
    gridArea: "1 / 1",
    width: "min-content",
    height: "min-content",
    zIndex: 1,
    opacity: ownerState.expanded ? 0 : 1,
    pointerEvents: ownerState.expanded ? "none" : "auto",
    transition: theme.transitions.create(["opacity"]),
  }),
);

const StyledTextField = styled(TextField)<{
  ownerState: OwnerState;
}>(({ theme, ownerState }) => ({
  gridArea: "1 / 1",
  overflowX: "clip",
  width: ownerState.expanded ? 260 : "var(--trigger-width)",
  opacity: ownerState.expanded ? 1 : 0,
  transition: theme.transitions.create(["width", "opacity"]),
}));

function DataGridToolbarInternal({
  toolbarStart,
  searchLabel,
  userId,
  comparisonMode = false,
  comparisonFilterModel,
  activeGroup = 1,
  filterGroup1Count = 0,
  filterGroup2Count = 0,
  onFilterGroup1Click,
  onFilterGroup2Click,
  onClearFilterGroup2,
  columns = [],
  onComparisonFilterChange,
  filterModel = { items: [] },
  onFilterModelChange,
}: DataGridToolbarInternalProps) {
  const { t } = useTranslation();
  const triggerId = useId();
  const menuId = useId();
  const [exportAnchor, setExportAnchor] = useState<HTMLElement | null>(null);
  const exportMenuOpen = Boolean(exportAnchor);
  const [filterAnchorEl, setFilterAnchorEl] = useState<HTMLElement | null>(null);
  const targetModel = comparisonFilterModel ?? filterModel;
  const isFiltered = targetModel.items.some(
    (item) => item.field === "user_id" && item.value === userId,
  );
  const userFilterLabel = comparisonFilterModel
    ? t(isFiltered ? "toolbar.removeMySystemsFilter" : "toolbar.compareMySystems")
    : t(isFiltered ? "toolbar.showAllSystems" : "toolbar.showMySystems");

  const handleToggleUserFilter = () => {
    if (!userId) return;

    const update = comparisonFilterModel ? onComparisonFilterChange : onFilterModelChange;
    const items = targetModel.items.filter((item) => item.field !== "user_id");
    if (!isFiltered) {
      items.push({
        id: `user-${comparisonFilterModel ? 2 : activeGroup}`,
        field: "user_id",
        operator: "equals",
        value: userId,
      });
    }
    update?.({ ...targetModel, items });
  };

  return (
    <Toolbar style={{ overflowX: "auto" }}>
      {toolbarStart && <Box sx={{ mr: "auto", flexShrink: 0 }}>{toolbarStart}</Box>}
      <Tooltip title={t("toolbar.columns")}>
        <ColumnsPanelTrigger render={<ToolbarButton />}>
          <ViewColumnIcon fontSize="small" />
        </ColumnsPanelTrigger>
      </Tooltip>

      {/* Comparison Filter Groups */}
      <Tooltip title={comparisonMode ? t("toolbar.filter1") : t("toolbar.filters")}>
        <Box
          sx={{
            border: activeGroup === 1 ? `2px solid ${CHART_COLORS.group1}` : "none",
            borderRadius: 1,
            display: "inline-flex",
          }}
        >
          <ToolbarButton
            aria-label={comparisonMode ? t("toolbar.filter1") : t("toolbar.filters")}
            onClick={(event: MouseEvent<HTMLElement>) => {
              onFilterGroup1Click?.();
              setFilterAnchorEl(event.currentTarget);
            }}
          >
            <Badge badgeContent={filterGroup1Count} color="success" variant="dot">
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <FilterListIcon fontSize="small" sx={{ color: CHART_COLORS.group1 }} />
                {comparisonMode && (
                  <Typography
                    variant="caption"
                    sx={{ color: CHART_COLORS.group1, fontWeight: "bold" }}
                  >
                    1
                  </Typography>
                )}
              </Box>
            </Badge>
          </ToolbarButton>
        </Box>
      </Tooltip>

      {onFilterGroup2Click && (
        <Tooltip title={t("toolbar.filter2")}>
          <Box
            sx={{
              border: activeGroup === 2 ? `2px solid ${CHART_COLORS.group2}` : "none",
              borderRadius: 1,
              opacity: comparisonMode ? 1 : 0.5,
              display: "inline-flex",
            }}
          >
            <ToolbarButton
              aria-label={t("toolbar.filter2")}
              disabled={!onFilterGroup2Click}
              onClick={(event: MouseEvent<HTMLElement>) => {
                onFilterGroup2Click?.();
                setFilterAnchorEl(event.currentTarget);
              }}
            >
              <Badge badgeContent={filterGroup2Count} color="success" variant="dot">
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                  <FilterListIcon fontSize="small" sx={{ color: CHART_COLORS.group2 }} />
                  <Typography
                    variant="caption"
                    sx={{ color: CHART_COLORS.group2, fontWeight: "bold" }}
                  >
                    2
                  </Typography>
                </Box>
              </Badge>
            </ToolbarButton>
          </Box>
        </Tooltip>
      )}

      {comparisonMode && onClearFilterGroup2 && (
        <Tooltip title={t("toolbar.clearFilter2")}>
          <ToolbarButton onClick={onClearFilterGroup2} size="small">
            <CancelIcon fontSize="small" sx={{ color: CHART_COLORS.group2 }} />
          </ToolbarButton>
        </Tooltip>
      )}

      <Divider orientation="vertical" variant="middle" flexItem sx={{ mx: 0.5 }} />

      <Tooltip title={t("toolbar.export")}>
        <ToolbarButton
          aria-label={t("toolbar.export")}
          id={triggerId}
          aria-controls={exportMenuOpen ? menuId : undefined}
          aria-haspopup="true"
          aria-expanded={exportMenuOpen ? "true" : undefined}
          onClick={(event) => setExportAnchor(event.currentTarget)}
        >
          <FileDownloadIcon fontSize="small" />
        </ToolbarButton>
      </Tooltip>

      <Menu
        id={menuId}
        anchorEl={exportAnchor}
        open={exportMenuOpen}
        onClose={() => setExportAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          list: {
            "aria-labelledby": triggerId,
          },
        }}
      >
        <ExportPrint render={<MenuItem />} onClick={() => setExportAnchor(null)}>
          {t("toolbar.print")}
        </ExportPrint>
        <ExportCsv
          options={{ utf8WithBom: true, delimiter: ";" }}
          render={<MenuItem />}
          onClick={() => setExportAnchor(null)}
        >
          {t("toolbar.downloadCsv")}
        </ExportCsv>
      </Menu>

      {userId && (
        <>
          <Divider orientation="vertical" variant="middle" flexItem sx={{ mx: 0.5 }} />
          <Tooltip title={userFilterLabel}>
            <ToolbarButton onClick={handleToggleUserFilter}>
              <Badge variant="dot" color="primary" invisible={!isFiltered}>
                <PersonIcon
                  fontSize="small"
                  sx={{
                    color: isFiltered ? "primary.main !important" : "action.active !important",
                    transition: "color 0.2s",
                  }}
                />
              </Badge>
            </ToolbarButton>
          </Tooltip>
        </>
      )}

      <StyledQuickFilter>
        <QuickFilterTrigger
          render={(triggerProps, state) => (
            <Tooltip title={searchLabel ?? t("toolbar.search")} enterDelay={0}>
              <StyledToolbarButton
                {...triggerProps}
                aria-label={searchLabel ?? t("toolbar.search")}
                ownerState={{ expanded: state.expanded }}
                color="default"
                aria-disabled={state.expanded}
              >
                <SearchIcon fontSize="small" />
              </StyledToolbarButton>
            </Tooltip>
          )}
        />
        <QuickFilterControl
          render={({ ref, ...controlProps }, state) => (
            <StyledTextField
              {...controlProps}
              ownerState={{ expanded: state.expanded }}
              inputRef={ref}
              aria-label={searchLabel ?? t("toolbar.search")}
              placeholder={searchLabel ?? t("toolbar.searchPlaceholder")}
              size="small"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                  endAdornment: state.value ? (
                    <InputAdornment position="end">
                      <QuickFilterClear
                        edge="end"
                        size="small"
                        aria-label={t("toolbar.clearSearch")}
                        material={{ sx: { marginRight: -0.75 } }}
                      >
                        <CancelIcon fontSize="small" />
                      </QuickFilterClear>
                    </InputAdornment>
                  ) : null,
                  ...controlProps.slotProps?.input,
                },
                ...controlProps.slotProps,
              }}
            />
          )}
        />
      </StyledQuickFilter>

      <MultiFilterPanel
        anchorEl={filterAnchorEl}
        columns={columns}
        groupColor={activeGroup === 1 ? CHART_COLORS.group1 : CHART_COLORS.group2}
        groupLabel={activeGroup === 1 ? t("multiFilter.group1") : t("multiFilter.group2")}
        model={filterModel}
        onChange={(model) => onFilterModelChange?.(model)}
        onClose={() => setFilterAnchorEl(null)}
      />
    </Toolbar>
  );
}

// Export the toolbar component directly with proper typing
export const DataGridToolbar: React.FC<DataGridToolbarInternalProps> = (props) => {
  return <DataGridToolbarInternal {...props} />;
};
