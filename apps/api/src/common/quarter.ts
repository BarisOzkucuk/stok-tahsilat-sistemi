/** Tarihten çeyrek dönem kimliği üretir: 2024-03-15 → "2024-Q1" */
export function toQuarterCycleId(d: Date): string {
  const quarter = Math.floor(d.getMonth() / 3) + 1;
  return `${d.getFullYear()}-Q${quarter}`;
}

export function parseQuarter(q: string): { year: number; quarter: number } {
  const [y, qq] = q.split('-Q');
  return { year: Number(y), quarter: Number(qq) };
}

/** Çeyreğin son günü (kapanış kontrolü için). Q1 → 31 Mart. UTC tabanlı. */
export function quarterEndDate(q: string): Date {
  const { year, quarter } = parseQuarter(q);
  // Date.UTC(year, quarter*3, 0) = ilgili çeyreğin son ayının son günü (UTC)
  return new Date(Date.UTC(year, quarter * 3, 0));
}

/**
 * Tahsilat vadesi = çeyreği izleyen ayın 5'i. Q1 → 5 Nisan, Q4 → 5 Ocak (sonraki yıl).
 * Saat dilimi kaymasını önlemek için düz "YYYY-MM-DD" string döner.
 */
export function quarterDueDate(q: string): string {
  const { year, quarter } = parseQuarter(q);
  const dueMonth = quarter === 4 ? 1 : quarter * 3 + 1; // Q1→4(Nisan), Q2→7, Q3→10, Q4→1
  const dueYear = quarter === 4 ? year + 1 : year;
  return `${dueYear}-${String(dueMonth).padStart(2, '0')}-05`;
}
