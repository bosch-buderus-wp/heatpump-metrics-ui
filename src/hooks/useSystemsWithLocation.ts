import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabaseClient";
import type { HeatingSystemWithLocation } from "../types/database.types";
import { useModelFamily } from "./useModelFamily";

export type SystemRow = HeatingSystemWithLocation & Record<string, unknown>;

export function useSystemsWithLocation() {
  const { family } = useModelFamily();
  return useQuery({
    queryKey: ["systems-with-location", family],
    staleTime: 30 * 60_000,
    gcTime: 30 * 60_000,
    queryFn: async () => {
      const rows: SystemRow[] = [];
      const size = 500;
      for (;;) {
        const { data, error } = await supabase
          .from("heating_systems_with_location_view")
          .select("*")
          .eq("model_family_id", family)
          .order("created_at", { ascending: false })
          .order("heating_id")
          .range(rows.length, rows.length + size - 1);
        if (error) throw error;
        rows.push(...(data as SystemRow[]));
        if (data.length < size) return rows;
      }
    },
  });
}
