import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSession } from "../layout/Layout";

type GridView = "systems" | "measurements" | "mine";
export function useGridView(hasChartValues = false) {
  const loggedIn = !!useSession().session?.user.id;
  const [view, setView] = useState<GridView>("systems");
  const mine = loggedIn && view === "mine";
  const measurements = hasChartValues && view === "measurements";
  const toggle = (loggedIn || hasChartValues) && (
    <GridViewToggle
      gridView={mine ? "mine" : measurements ? "measurements" : "systems"}
      onChange={setView}
      loggedIn={loggedIn}
      hasChartValues={hasChartValues}
    />
  );
  return { mine, measurements, toggle };
}

function GridViewToggle({
  loggedIn,
  hasChartValues,
  gridView,
  onChange,
}: {
  loggedIn: boolean;
  hasChartValues: boolean;
  gridView: GridView;
  onChange: (view: GridView) => void;
}) {
  const { t } = useTranslation();
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={gridView}
      onChange={(_, value) => {
        if (value) onChange(value);
      }}
      sx={{ "& button": { textTransform: "none", py: 0.25, px: 1, fontSize: 12 } }}
    >
      <ToggleButton value="systems">{t("nav.systems")}</ToggleButton>
      {hasChartValues && <ToggleButton value="measurements">{t("nav.measurements")}</ToggleButton>}
      {loggedIn && <ToggleButton value="mine">{t("nav.myMeasurements")}</ToggleButton>}
    </ToggleButtonGroup>
  );
}
