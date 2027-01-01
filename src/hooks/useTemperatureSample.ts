import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabaseClient";
import type { Database } from "../types/database.types";
import { useModelFamily } from "./useModelFamily";
import { type SelectableRow, useSystemSelection } from "./useSystemSelection";

const samplingRpc = "sample_daily_values_by_system_ids";

export function useTemperatureSample(
  rows: readonly SelectableRow[] | undefined,
  currentUserId: string | null,
) {
  const { family } = useModelFamily();
  const { ids, enabled } = useSystemSelection(rows);
  return useQuery<Database["public"]["Functions"][typeof samplingRpc]["Returns"]>({
    queryKey: [samplingRpc, family, currentUserId, ids],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc(samplingRpc, {
          p_system_ids: ids,
          p_max_rows: 1000,
          p_outdoor_temperature_bin_width_k: 2,
          p_current_user_id: currentUserId,
          p_model_family: family,
        })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
}
