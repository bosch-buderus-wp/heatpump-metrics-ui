import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { useTranslation } from "react-i18next";

type GridView = "systems" | "measurements";

export function GridViewToggle({
  gridView,
  onChange,
}: {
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
      <ToggleButton value="measurements">{t("nav.measurements")}</ToggleButton>
    </ToggleButtonGroup>
  );
}
