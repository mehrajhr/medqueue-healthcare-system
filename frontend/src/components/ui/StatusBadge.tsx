const styles: Record<string, string> = {
  CONFIRMED: 'bg-blue-50 text-blue-700 ring-blue-100',
  IN_CONSULTATION: 'bg-teal-50 text-teal-800 ring-teal-100',
  WAITING: 'bg-amber-50 text-amber-800 ring-amber-100',
  COMPLETED: 'bg-emerald-50 text-emerald-800 ring-emerald-100',
  DELAYED: 'bg-amber-50 text-amber-800 ring-amber-100',
  CANCELLED: 'bg-slate-100 text-slate-600 ring-slate-200',
  NO_SHOW: 'bg-rose-50 text-rose-700 ring-rose-100',
  LEAVE: 'bg-rose-50 text-rose-700 ring-rose-100',
};
export function StatusBadge({ status }: { status: string }) {
  const label = status.toLowerCase().replaceAll('_', ' ');
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset ${styles[status] ?? 'bg-slate-100 text-slate-600 ring-slate-200'}`}>{label}</span>;
}
