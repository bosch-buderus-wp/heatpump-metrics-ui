import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import dayjs from "dayjs";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useSession } from "../components/common/layout/Layout";
import { MonthYearPicker } from "../components/form";
import { YearPicker } from "../components/form/YearPicker";
import { SystemConsumptionToggle } from "../components/ui/SystemConsumptionToggle";
import { useModelFamily } from "../hooks/useModelFamily";
import type { Period } from "../hooks/useOverviewChart";
import { useSystem } from "../hooks/useSystem";
import { familyPath } from "../lib/modelFamilies";
import { DailyMeasurements } from "./DailyMeasurements";
import { PeriodMeasurements } from "./PeriodMeasurements";

export default function MyMeasurements() {
  const { t } = useTranslation();
  const { family } = useModelFamily();
  const { session } = useSession();
  return (
    <section>
      <h2>{t("nav.myMeasurements")}</h2>
      {session ? (
        <OwnerMeasurements />
      ) : (
        <Link className="btn" to={familyPath("/login", family)}>
          {t("nav.login")}
        </Link>
      )}
    </section>
  );
}

export function OwnerMeasurements({
  period: fixed,
  toolbarStart,
  initialKind = "monthly",
}: {
  period?: Period;
  toolbarStart?: ReactNode;
  initialKind?: Period["kind"];
}) {
  const { t } = useTranslation();
  const { family, setFamily } = useModelFamily();
  const owner = useSession().session?.user.id;
  const { data: system, isLoading, error } = useSystem(owner);
  const [kind, setKind] = useState(initialKind);
  const [day, setDay] = useState(() => dayjs().format("YYYY-MM-DD"));
  const [month, setMonth] = useState(() => ({ year: dayjs().year(), month: dayjs().month() + 1 }));
  const [year, setYear] = useState(month.year);
  const period: Period =
    fixed ??
    (kind === "daily" ? { kind, day } : kind === "monthly" ? { kind, ...month } : { kind, year });
  if (!owner) return null;
  if (
    isLoading ||
    error ||
    !system ||
    system.user_id !== owner ||
    system.model_family_id !== family
  ) {
    return (
      <div>
        {toolbarStart}
        {isLoading ? (
          <p>{t("common.loading")}</p>
        ) : error ? (
          <p role="alert">{error.message}</p>
        ) : !system || system.user_id !== owner ? (
          <p>
            {t("myMeasurements.noSystem")}{" "}
            <Link to={familyPath("/my-account", family)}>{t("nav.myAccount")}</Link>
          </p>
        ) : (
          <button type="button" className="btn" onClick={() => setFamily(system.model_family_id)}>
            {t("myMeasurements.switchFamily")}
          </button>
        )}
      </div>
    );
  }
  return (
    <>
      {!fixed && (
        <div className="filter-container">
          <ToggleButtonGroup
            exclusive
            size="small"
            value={kind}
            onChange={(_, value) => {
              if (value) setKind(value);
            }}
          >
            <ToggleButton value="daily">{t("myMeasurements.hourly")}</ToggleButton>
            <ToggleButton value="monthly">{t("nav.daily")}</ToggleButton>
            <ToggleButton value="yearly">{t("nav.monthly")}</ToggleButton>
          </ToggleButtonGroup>
          {kind === "daily" ? (
            <input
              type="date"
              aria-label={t("common.date")}
              className="form-input"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          ) : kind === "monthly" ? (
            <MonthYearPicker {...month} onChange={setMonth} />
          ) : (
            <YearPicker year={year} onChange={setYear} />
          )}
          {!toolbarStart && <SystemConsumptionToggle />}
        </div>
      )}
      {period.kind === "daily" && !period.day ? (
        <>
          {toolbarStart}
          <p>{t("myMeasurements.chooseDay")}</p>
        </>
      ) : period.kind === "daily" ? (
        <DailyMeasurements
          key={period.day}
          system={system}
          date={period.day}
          toolbarStart={toolbarStart}
        />
      ) : (
        <PeriodMeasurements
          key={period.kind}
          system={system}
          period={period}
          toolbarStart={toolbarStart}
        />
      )}
    </>
  );
}
