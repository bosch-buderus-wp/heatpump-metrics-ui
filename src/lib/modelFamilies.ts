export const DEFAULT_MODEL_FAMILY = "cs5800_6800";
export const MODEL_FAMILY_IDS = [
  DEFAULT_MODEL_FAMILY,
  "cs3800",
  "cs8800",
  "cs7001",
  "cs7400",
] as const;
export function normalizeModelFamily(value: string | null): string {
  return MODEL_FAMILY_IDS.some((id) => id === value) ? (value as string) : DEFAULT_MODEL_FAMILY;
}
export function familyPath(path: string, family: string): string {
  const [pathname, search = ""] = path.split("?");
  const params = new URLSearchParams(search);
  params.set("family", family);
  return `${pathname}?${params}`;
}
