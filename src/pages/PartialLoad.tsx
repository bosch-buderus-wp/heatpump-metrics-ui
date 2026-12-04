import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PartialLoadChart } from "../components/common/charts/PartialLoadChart";
import { PageLayout } from "../components/common/layout";
import { useSession } from "../components/common/layout/Layout";
import { MonthYearPicker } from "../components/form";
import { useModelFamily } from "../hooks/useModelFamily";
import {
  computePartialLoadPoints,
  knownOutdoorUnits,
  maxPowerTableForFamily,
  type PartialLoadRow,
} from "../lib/partialLoad";
import { supabase } from "../lib/supabaseClient";

// The API returns at most 2500 rows per request. The view is expensive, so the month is
// loaded in weekly chunks, two at a time (more parallel requests run into the statement timeout).
const PAGE_SIZE = 2500;
const CHUNK_DAYS = 7;
const PARALLEL_CHUNKS = 2;
const MAX_PAGES_PER_CHUNK = 10;
const COLUMNS =
  "heating_id,user_id,name,created_at,model_odu,outdoor_temperature_c,electrical_energy_kwh,electrical_energy_heating_kwh,thermal_energy_heating_kwh";

interface FetchResult {
  rows: PartialLoadRow[];
  truncated: boolean;
}

async function fetchChunk(
  family: string,
  outdoorUnits: string[],
  from: dayjs.Dayjs,
  to: dayjs.Dayjs,
): Promise<FetchResult> {
  const rows: PartialLoadRow[] = [];
  for (let page = 0; page < MAX_PAGES_PER_CHUNK; page++) {
    const offset = page * PAGE_SIZE;
    const { data, error } = await supabase
      .from("measurement_deltas_view")
      .select(COLUMNS)
      .eq("model_family_id", family)
      // biome-ignore lint/suspicious/noExplicitAny: enum values are checked by the max-power table
      .in("model_odu", outdoorUnits as any)
      .gte("created_at", from.toISOString())
      .lt("created_at", to.toISOString())
      .order("created_at")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as PartialLoadRow[]));
    if ((data ?? []).length < PAGE_SIZE) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

async function fetchMonth(
  family: string,
  outdoorUnits: string[],
  month: number,
  year: number,
): Promise<FetchResult> {
  const start = dayjs(new Date(year, month - 1, 1)).startOf("month");
  const monthEnd = start.add(1, "month");
  const tomorrow = dayjs().add(1, "day").startOf("day");
  const end = monthEnd.isBefore(tomorrow) ? monthEnd : tomorrow;
  const chunks: [dayjs.Dayjs, dayjs.Dayjs][] = [];
  for (let from = start; from.isBefore(end); from = from.add(CHUNK_DAYS, "day")) {
    const to = from.add(CHUNK_DAYS, "day");
    chunks.push([from, to.isBefore(end) ? to : end]);
  }

  const results: FetchResult[] = [];
  for (let i = 0; i < chunks.length; i += PARALLEL_CHUNKS) {
    const batch = chunks.slice(i, i + PARALLEL_CHUNKS);
    results.push(
      ...(await Promise.all(batch.map(([from, to]) => fetchChunk(family, outdoorUnits, from, to)))),
    );
  }
  return {
    rows: results.flatMap((result) => result.rows),
    truncated: results.some((result) => result.truncated),
  };
}

export default function PartialLoad() {
  const { family } = useModelFamily();
  const { session } = useSession();
  const { t } = useTranslation();
  const [month, setMonth] = useState(Number(dayjs().format("M")));
  const [year, setYear] = useState(Number(dayjs().format("YYYY")));
  const [onlyMine, setOnlyMine] = useState(false);

  const outdoorUnits = useMemo(() => knownOutdoorUnits(family), [family]);
  const currentUserId = session?.user?.id ?? null;

  const { data, isLoading, error } = useQuery({
    queryKey: ["partial-load", family, month, year],
    queryFn: () => fetchMonth(family, outdoorUnits, month, year),
    enabled: outdoorUnits.length > 0,
  });

  const allPoints = useMemo(
    () => computePartialLoadPoints(data?.rows ?? [], maxPowerTableForFamily(family)),
    [data, family],
  );
  const points = useMemo(
    () =>
      onlyMine && currentUserId ? allPoints.filter((p) => p.user_id === currentUserId) : allPoints,
    [allPoints, onlyMine, currentUserId],
  );
  const systemCount = useMemo(() => new Set(points.map((p) => p.heating_id)).size, [points]);

  return (
    <PageLayout
      titleKey="partialLoad.title"
      infoKey="partialLoad.info"
      error={error}
      isLoading={isLoading}
      chartControls={
        <div className="filter-container">
          <MonthYearPicker
            month={month}
            year={year}
            onChange={({ month: m, year: y }) => {
              setMonth(m);
              setYear(y);
            }}
          />
          {currentUserId && (
            <label className="flex-center-gap-sm">
              <input
                type="checkbox"
                checked={onlyMine}
                onChange={(e) => setOnlyMine(e.target.checked)}
              />
              {t("partialLoad.onlyMine")}
            </label>
          )}
        </div>
      }
      chart={
        outdoorUnits.length === 0 ? (
          <div className="chart-no-data-card card">
            <p className="muted">{t("partialLoad.noMaxPower")}</p>
          </div>
        ) : (
          <PartialLoadChart points={points} />
        )
      }
    >
      {outdoorUnits.length > 0 && (
        <p className="muted">
          {t("partialLoad.summary", {
            hours: points.length,
            systems: systemCount,
            units: outdoorUnits.map((odu) => `${odu} kW`).join(", "),
          })}
          {data?.truncated ? ` ${t("partialLoad.truncated")}` : ""}
        </p>
      )}
    </PageLayout>
  );
}
