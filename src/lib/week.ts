/** ISO 周：周一开始。返回 2026-W51 这样的键 */
export function isoWeek(d: Date = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const year = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return { key: `${year}-W${String(week).padStart(2, '0')}`, year, week };
}

/** 该日期所在周的周一（UTC 0 点） */
export function weekStart(d: Date = new Date()): Date {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() - (day - 1));
  return t;
}

export function addDays(d: Date, n: number): Date {
  const t = new Date(d);
  t.setUTCDate(t.getUTCDate() + n);
  return t;
}

/**
 * 采集日：YouTube 配额在太平洋时间 0 点重置，所以采集的「一天」也按太平洋时间算。
 * day 是该日期的 UTC 0 点（写入 DATE 列用），start 是这一天开始的时刻，hour 是太平洋时间的小时。
 */
export function collectDay(now: Date = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  const key = `${p.year}-${p.month}-${p.day}`;
  const hour = Number(p.hour);
  // 夏令时切换当天会差 1 小时，对采集没有影响
  const start = new Date(Math.floor(now.getTime() / 1000) * 1000 - (hour * 3600 + Number(p.minute) * 60 + Number(p.second)) * 1000);
  return { key, day: new Date(`${key}T00:00:00Z`), start, hour };
}
