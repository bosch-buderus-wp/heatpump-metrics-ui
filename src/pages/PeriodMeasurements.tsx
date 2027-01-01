import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import type { GridFilterModel } from "@mui/x-data-grid";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataGridWrapper } from "../components/common/data-grid";
import { useSession } from "../components/common/layout/Layout";
import { MonthYearPicker } from "../components/form";
import { YearPicker } from "../components/form/YearPicker";
import { useModelFamily } from "../hooks/useModelFamily";
import type { Period } from "../hooks/useOverviewChart";
import { useSystemConsumptionRows } from "../hooks/useSystemConsumptionMode";
import type { SystemRow } from "../hooks/useSystemsWithLocation";
import { hasHighDailyConsumption } from "../lib/dataQuality";
import { supabase } from "../lib/supabaseClient";
import { commonHiddenColumns, getTimeSeriesColumns } from "../lib/tableHelpers";
import type { Database } from "../types/database.types";

type Views = Database["public"]["Views"];
type Row = Views["daily_values_view"]["Row"] | Views["monthly_values_view"]["Row"];

export function PeriodMeasurements({
  system,
  period: fixedPeriod,
  selectYear = false,
  onClose,
}: {
  system: SystemRow;
  selectYear?: boolean;
  period?: Exclude<Period, { kind: "daily" }>;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { family } = useModelFamily();
  const owner = useSession().session?.user.id;
  const allowed = !!owner && owner === system.user_id;
  const locale = i18n.resolvedLanguage || i18n.language || "de";
  const [filter, setFilter] = useState<GridFilterModel>({ items: [] });
  const [month, setMonth] = useState(() => ({ year: dayjs().year(), month: dayjs().month() + 1 }));
  const period =
    fixedPeriod ??
    (selectYear
      ? { kind: "yearly" as const, year: month.year }
      : { kind: "monthly" as const, ...month });
  const monthly = period.kind === "monthly";
  const columns = useMemo(
    () => getTimeSeriesColumns(t, monthly ? "date" : "month", locale),
    [t, monthly, locale],
  );
  const { data, error, isLoading } = useQuery<Row[]>({
    queryKey: [period.kind, "details", family, period, system.heating_id, owner],
    enabled: allowed,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (!owner || !allowed) throw new Error("Missing measurement owner");
      if (monthly) {
        const start = dayjs(`${period.year}-${period.month}-01`);
        const response = await supabase
          .from("daily_values_view")
          .select("*")
          .eq("model_family_id", family)
          .eq("heating_id", system.heating_id)
          .eq("user_id", owner)
          .gte("date", start.format("YYYY-MM-DD"))
          .lt("date", start.add(1, "month").format("YYYY-MM-DD"))
          .order("date", { ascending: false })
          .abortSignal(signal);
        if (response.error) throw response.error;
        return response.data.map((row) => ({
          ...row,
          qualityPeriod: "day" as const,
          highDailyConsumption: hasHighDailyConsumption(row),
        }));
      }
      const response = await supabase
        .from("monthly_values_view")
        .select("*")
        .eq("model_family_id", family)
        .eq("heating_id", system.heating_id)
        .eq("user_id", owner)
        .eq("year", period.year)
        .order("month", { ascending: false })
        .abortSignal(signal);
      if (response.error) throw response.error;
      return response.data;
    },
  });
  const rows = useSystemConsumptionRows(data, monthly ? "day" : "month");
  if (!allowed) return null;
  return (
    <Dialog open fullWidth maxWidth="xl" onClose={onClose}>
      <DialogTitle>
        {system.name}
        {fixedPeriod && ` · ${monthly ? `${period.month}/${period.year}` : period.year}`}
      </DialogTitle>
      <DialogContent>
        {!fixedPeriod &&
          (selectYear ? (
            <YearPicker year={month.year} onChange={(year) => setMonth({ ...month, year })} />
          ) : (
            <MonthYearPicker {...month} onChange={setMonth} />
          ))}
        {error && <div role="alert">{error.message}</div>}
        <DataGridWrapper
          rows={rows ?? []}
          columns={columns}
          loading={isLoading}
          getRowId={(row) => String("date" in row ? row.date : row.month)}
          columnVisibilityModel={commonHiddenColumns}
          activeFilterModel={filter}
          onFilterModelChange={setFilter}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t("common.close")}</Button>
      </DialogActions>
    </Dialog>
  );
}
