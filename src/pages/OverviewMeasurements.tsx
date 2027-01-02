import type { GridColDef, GridFilterModel } from "@mui/x-data-grid";
import { type ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataGridWrapper } from "../components/common/data-grid";
import type { useOverviewChart } from "../hooks/useOverviewChart";
import { calculateSystemAz } from "../lib/chartDataProcessing";
import { filterRealisticDataForCharts, filterSystemsByRealisticCOP } from "../lib/dataQuality";
import { getAllDataGridColumns } from "../lib/tableHelpers";

type Props = Pick<
  ReturnType<typeof useOverviewChart>,
  "series" | "comparison" | "histogramDataSource" | "rows" | "loading"
> & {
  toolbarStart: ReactNode;
  indexField: string;
  distribution: boolean;
  metricMode: "cop" | "energy";
};

export function OverviewMeasurements({
  toolbarStart,
  indexField,
  distribution,
  metricMode,
  series,
  comparison,
  histogramDataSource,
  rows,
  loading,
}: Props) {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<GridFilterModel>({ items: [] });
  const data = useMemo(() => {
    if (distribution) {
      const names = new Map(rows.map((row) => [row.heating_id, row.name]));
      const valid = filterRealisticDataForCharts(histogramDataSource);
      const systems = filterSystemsByRealisticCOP(
        calculateSystemAz(valid, metricMode),
        metricMode === "cop",
      );
      const ids = new Set(systems.map((system) => system.heatingId));
      return valid
        .filter((row) => ids.has(row.heating_id))
        .map((row) => ({ ...row, id: row.heating_id, name: names.get(row.heating_id) }));
    }
    return (comparison ?? [{ id: "all", name: "", data: series }]).flatMap((group) =>
      group.data
        .map((row) => ({
          ...row,
          id: `${group.id}-${row[indexField]}`,
          group: group.name,
          [indexField]: indexField === "date" ? row.date : Number(row[indexField]),
        }))
        .sort((a, b) =>
          String(a[indexField]).localeCompare(String(b[indexField]), undefined, { numeric: true }),
        ),
    );
  }, [distribution, rows, histogramDataSource, metricMode, comparison, series, indexField]);
  const columns = useMemo(() => {
    const c = getAllDataGridColumns(t, i18n?.resolvedLanguage);
    const result: GridColDef[] = [];
    if (distribution) result.push(c.name);
    else {
      if (comparison) result.push({ field: "group", headerName: t("toolbar.group"), width: 125 });
      result.push(
        indexField === "hour"
          ? { field: "hour", headerName: t("common.hour"), type: "number", width: 90 }
          : c[indexField],
      );
    }
    const energy = [c.electricalEnergy, c.electricalEnergyHeating];
    const cop = [c.az, c.azHeating];
    result.push(...(metricMode === "cop" ? [...cop, ...energy] : [...energy, ...cop]));
    if (distribution || indexField !== "hour") result.push(c.thermalEnergy);
    if (distribution) result.push(c.thermalEnergyHeating);
    else result.push(c.outdoorTemperature, c.flowTemperature);
    return result;
  }, [t, i18n, distribution, comparison, indexField, metricMode]);
  return (
    <DataGridWrapper<(typeof data)[number]>
      toolbarStart={toolbarStart}
      rows={data}
      columns={columns}
      getRowId={(row) => row.id}
      loading={loading}
      activeFilterModel={filter}
      onFilterModelChange={setFilter}
    />
  );
}
