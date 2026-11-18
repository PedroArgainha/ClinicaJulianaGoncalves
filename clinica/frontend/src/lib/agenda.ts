import type { StaffBooking } from './api';

const colors = [
  { background: '#DBEAFE', border: '#2563EB', color: '#1E3A5F' },
  { background: '#DCFCE7', border: '#16A34A', color: '#14532D' },
  { background: '#EDE9FE', border: '#7C3AED', color: '#4C1D95' },
  { background: '#FCE7F3', border: '#DB2777', color: '#831843' },
  { background: '#FFEDD5', border: '#EA580C', color: '#7C2D12' },
  { background: '#CCFBF1', border: '#0D9488', color: '#134E4A' },
];
export function getBookingColor(id: number) {
  return colors[((id % colors.length) + colors.length) % colors.length];
}

/** Colunas por grupo de intervalos sobrepostos; intervalos adjacentes não colidem. */
export function rangeLayout(items: StaffBooking[]) {
  const sorted = [...items].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.endsAt.localeCompare(b.endsAt));
  const groups: StaffBooking[][] = [];
  let group: StaffBooking[] = [];
  let maxEnd = 0;
  for (const b of sorted) {
    const from = new Date(b.startsAt).getTime();
    const to = new Date(b.endsAt).getTime();
    if (group.length && from >= maxEnd) { groups.push(group); group = []; maxEnd = 0; }
    group.push(b); maxEnd = Math.max(maxEnd, to);
  }
  if (group.length) groups.push(group);
  const layout = new Map<number, { column: number; count: number }>();
  for (const g of groups) {
    const columnEnds: number[] = [];
    for (const b of g) {
      const from = new Date(b.startsAt).getTime();
      let col = columnEnds.findIndex(end => end <= from);
      if (col === -1) { col = columnEnds.length; columnEnds.push(0); }
      columnEnds[col] = new Date(b.endsAt).getTime();
      layout.set(b.id, { column: col, count: 0 });
    }
    for (const b of g) layout.set(b.id, { column: layout.get(b.id)!.column, count: columnEnds.length });
  }
  return layout;
}
