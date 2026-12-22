const STEPS = [50_000, 100_000, 250_000, 500_000, 1e6, 2.5e6, 5e6, 1e7, 2.5e7, 5e7, 1e8, 2.5e8, 5e8, 1e9];
const MAX_WEEKS = 260; // 超过 5 年的推算没有参考价值，不显示

/** 下一个订阅里程碑：进度、差多少、按本周增长还要几周 */
export function milestone(subs: bigint | null, weekly: bigint | null) {
  if (subs === null) return null;
  const v = Number(subs);
  const i = STEPS.findIndex((s) => s > v);
  if (i < 0) return null;
  const next = STEPS[i];
  const prev = i ? STEPS[i - 1] : 0;
  const w = weekly === null ? 0 : Number(weekly);
  const weeks = w > 0 ? Math.ceil((next - v) / w) : 0;
  return { next, left: next - v, pct: Math.floor(((v - prev) / (next - prev)) * 100), weeks: weeks <= MAX_WEEKS ? weeks : 0 };
}
