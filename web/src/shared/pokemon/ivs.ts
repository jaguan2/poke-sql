export const ivLabels = ["HP", "Attack", "Defense", "Sp. Attack", "Sp. Defense", "Speed"] as const;
export type IVs = [number, number, number, number, number, number];

export function validIVs(value: unknown): value is IVs {
  return Array.isArray(value) && value.length === ivLabels.length
    && ivLabels.every((_, i) => Number.isInteger(value[i]) && value[i] >= 0 && value[i] <= 31);
}

export function appraisal(ivs: IVs) {
  const total = ivs.reduce((sum, n) => sum + n, 0);
  const percent = total * 100 / 186;
  const stars = percent >= 80 ? 3 : percent >= 65 ? 2 : percent >= 50 ? 1 : 0;
  return { total, percentage: Math.round(percent * 10) / 10, stars, perfect: total === 186 };
}
