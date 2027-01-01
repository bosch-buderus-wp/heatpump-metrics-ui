import dayjs from "dayjs";
import { useState } from "react";
import { YearPicker } from "../components/form/YearPicker";
import { Overview } from "./Overview";

export default function Yearly() {
  const [year, setYear] = useState(() => dayjs().subtract(1, "month").year());
  return (
    <Overview period={{ kind: "yearly", year }}>
      <div className="flex-center-gap-sm page-year-filter-group">
        <YearPicker id="yearly-year-select" year={year} onChange={setYear} />
      </div>
    </Overview>
  );
}
