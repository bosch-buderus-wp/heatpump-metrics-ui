import dayjs from "dayjs";
import { useState } from "react";
import { MonthYearPicker } from "../components/form";
import { Overview } from "./Overview";

export default function Monthly() {
  const [period, setPeriod] = useState(() => ({
    year: dayjs().year(),
    month: dayjs().month() + 1,
  }));
  return (
    <Overview period={{ kind: "monthly", ...period }}>
      <MonthYearPicker {...period} onChange={setPeriod} />
    </Overview>
  );
}
