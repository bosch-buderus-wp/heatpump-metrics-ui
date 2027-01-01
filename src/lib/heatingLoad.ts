export type HeatingLoadAnalysis = {
  points: { x: number; y: number; date: string }[];
  regression: { slope: number; intercept: number } | null;
  estimate: number | null;
  minTemperature: number | null;
  maxTemperature: number | null;
  startDate: string | null;
  endDate: string | null;
  extrapolation: number | null;
};
