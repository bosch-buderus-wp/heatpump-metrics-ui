import { useTranslation } from "react-i18next";

const years = Array.from({ length: 26 }, (_, i) => 2025 + i);
export function YearPicker({
  year,
  onChange,
  id,
}: {
  year: number;
  onChange: (year: number) => void;
  id?: string;
}) {
  const { t } = useTranslation();
  return (
    <select
      id={id}
      aria-label={t("common.year")}
      value={year}
      onChange={(event) => onChange(Number(event.target.value))}
      className="form-select page-filter-select-year"
    >
      {years.map((value) => (
        <option key={value} value={value}>
          {value}
        </option>
      ))}
    </select>
  );
}
