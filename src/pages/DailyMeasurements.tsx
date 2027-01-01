import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import type { GridFilterModel } from "@mui/x-data-grid";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataGridWrapper } from "../components/common/data-grid";
import { useSession } from "../components/common/layout/Layout";
import { ConfirmDialog } from "../components/ui";
import { useDeleteMeasurement } from "../hooks/useDeleteOperations";
import { useModelFamily } from "../hooks/useModelFamily";
import { useSystemConsumptionRows } from "../hooks/useSystemConsumptionMode";
import type { SystemRow } from "../hooks/useSystemsWithLocation";
import { hasHighEnergyDelta } from "../lib/dataQuality";
import { supabase } from "../lib/supabaseClient";
import { commonHiddenColumns, getTimeSeriesColumns } from "../lib/tableHelpers";
import type { Database } from "../types/database.types";

type MeasurementDeltaRow = Database["public"]["Views"]["measurement_deltas_view"]["Row"];

export function DailyMeasurements({
  system,
  date,
  onClose,
}: {
  system: SystemRow;
  date: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { family } = useModelFamily();
  const owner = useSession().session?.user.id;
  const allowed = !!owner && owner === system.user_id;
  const [filter, setFilter] = useState<GridFilterModel>({ items: [] });
  const columns = useMemo(() => getTimeSeriesColumns(t, "time"), [t]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [measurementToDelete, setMeasurementToDelete] = useState<string | null>(null);

  // Delete mutation
  const deleteMutation = useDeleteMeasurement();

  // Handle delete action
  const handleDeleteClick = useCallback((rowId: string | number) => {
    setMeasurementToDelete(String(rowId));
    setDeleteDialogOpen(true);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (!measurementToDelete) return;

    try {
      await deleteMutation.mutateAsync(measurementToDelete);
      setDeleteDialogOpen(false);
      setMeasurementToDelete(null);
    } catch (error) {
      console.error("Failed to delete measurement:", error);
      // Error handling - the mutation will handle error display
    }
  }, [measurementToDelete, deleteMutation]);

  const handleDeleteCancel = useCallback(() => {
    setDeleteDialogOpen(false);
    setMeasurementToDelete(null);
  }, []);

  const { data, isLoading, error } = useQuery({
    queryKey: ["measurement_deltas_view", date, family, system.heating_id, owner],
    enabled: allowed,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (!owner || !allowed) throw new Error("Missing measurement owner");
      const start = dayjs(date).startOf("day").toISOString();
      const end = dayjs(date).add(1, "day").startOf("day").toISOString();
      const { data, error } = await supabase
        .from("measurement_deltas_view")
        .select("*")
        .eq("model_family_id", family)
        .eq("heating_id", system.heating_id)
        .eq("user_id", owner)
        .gte("created_at", start)
        .lt("created_at", end)
        .order("created_at", { ascending: false })
        .order("id")
        .abortSignal(signal);
      if (error) throw error;
      return data as MeasurementDeltaRow[];
    },
  });
  const qualityData = useMemo(
    () =>
      data?.map((row) => ({
        ...row,
        qualityPeriod: "hour" as const,
        highEnergyDelta: hasHighEnergyDelta(row),
      })),
    [data],
  );
  const displayData = useSystemConsumptionRows(qualityData, "hour");

  if (!allowed) return null;
  return (
    <Dialog open fullWidth maxWidth="xl" onClose={onClose}>
      <DialogTitle>
        {system.name} · {date}
      </DialogTitle>
      <DialogContent>
        {(error || deleteMutation.error) && (
          <div role="alert">{(error ?? deleteMutation.error)?.message}</div>
        )}
        <DataGridWrapper
          rows={displayData ?? []}
          columns={columns}
          loading={isLoading}
          getRowId={(row) => row.id as string}
          columnVisibilityModel={commonHiddenColumns}
          activeFilterModel={filter}
          onFilterModelChange={setFilter}
          onDeleteRow={handleDeleteClick}
          deleteDisabled={deleteMutation.isPending}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t("common.close")}</Button>
      </DialogActions>
      <ConfirmDialog
        open={deleteDialogOpen}
        title={t("deleteConfirm.deleteMeasurement")}
        message={t("deleteConfirm.deleteMeasurementMessage")}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
        isLoading={deleteMutation.isPending}
        loadingText={t("deleteConfirm.deleting")}
      />
    </Dialog>
  );
}
