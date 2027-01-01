import dayjs from "dayjs";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Overview } from "./Overview";

export default function Daily() {
  const { t } = useTranslation();
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));
  return (
    <Overview period={{ kind: "daily", day: date }}>
      <div className="flex-center-gap-sm">
        <button
          type="button"
          onClick={() => setDate(dayjs(date).subtract(1, "day").format("YYYY-MM-DD"))}
          title={t("common.previousDay") || "Previous day"}
          className="nav-button"
        >
          ◀
        </button>
        <input
          id="daily-date-picker"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="form-input"
        />
        <button
          type="button"
          onClick={() => setDate(dayjs(date).add(1, "day").format("YYYY-MM-DD"))}
          title={t("common.nextDay") || "Next day"}
          className="nav-button"
        >
          ▶
        </button>
      </div>
    </Overview>
  );
}
