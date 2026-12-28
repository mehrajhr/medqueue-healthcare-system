'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ClipboardList, Filter, LoaderCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApiError, apiRequest } from '@/lib/api';

interface AuditItem { id: string; actorId: string; role: string; action: string; entity: string; entityId: string; previousState: unknown; newState: unknown; createdAt: string; actor: { id: string; name: string; email: string }; branch: { id: string; name: string } | null }
interface AuditResult { items: AuditItem[]; pagination: { page: number; limit: number; total: number; pages: number } }
export function AuditLogPage() {
  const [items, setItems] = useState<AuditItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [entity, setEntity] = useState('');
  const [action, setAction] = useState('');
  const [draftEntity, setDraftEntity] = useState('');
  const [draftAction, setDraftAction] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (nextPage: number, nextEntity: string, nextAction: string) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: String(nextPage), limit: '25' });
      if (nextEntity) query.set('entity', nextEntity);
      if (nextAction) query.set('action', nextAction);
      const result = await apiRequest<AuditResult>(`/audit?${query.toString()}`);
      setItems(result.items); setPage(result.pagination.page); setPages(Math.max(1, result.pagination.pages)); setTotal(result.pagination.total);
    } catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not load audit history.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(1, '', ''); }, [load]);

  function applyFilters(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setEntity(draftEntity.trim()); setAction(draftAction.trim()); void load(1, draftEntity.trim(), draftAction.trim()); }
  function clearFilters() { setDraftEntity(''); setDraftAction(''); setEntity(''); setAction(''); void load(1, '', ''); }

  return <DashboardShell allowedRoles={['ADMIN', 'RECEPTIONIST', 'DOCTOR']} title="Audit history">
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-slate-500">Read-only change history</p><h2 className="mt-1 text-xl font-semibold text-secondary">Who changed what, and when.</h2></div><span className="rounded-full bg-base-300/60 px-3 py-1.5 text-xs font-medium text-slate-600">{total.toLocaleString()} events</span></div>
      <form onSubmit={applyFilters} className="flex flex-col gap-3 rounded-2xl border border-base-300 bg-white p-4 shadow-card sm:flex-row sm:items-end"><label className="form-control flex-1"><span className="label-text mb-1 text-xs font-medium">Entity</span><input value={draftEntity} onChange={(event) => setDraftEntity(event.target.value)} placeholder="appointment, doctor, queueEntry" className="input input-bordered input-sm bg-white" /></label><label className="form-control flex-1"><span className="label-text mb-1 text-xs font-medium">Action</span><input value={draftAction} onChange={(event) => setDraftAction(event.target.value)} placeholder="appointment.created" className="input input-bordered input-sm bg-white" /></label><div className="flex gap-2"><button className="btn btn-primary btn-sm rounded-lg"><Filter size={14} />Apply</button><button type="button" onClick={clearFilters} className="btn btn-ghost btn-sm rounded-lg">Clear</button><button type="button" onClick={() => void load(page, entity, action)} aria-label="Refresh audit history" className="btn btn-ghost btn-sm btn-square"><RefreshCw size={15} /></button></div></form>
      {loading ? <div className="grid min-h-64 place-items-center rounded-2xl border border-base-300 bg-white"><LoaderCircle className="animate-spin text-primary" /></div> : items.length === 0 ? <EmptyState icon={<ClipboardList size={19} />} title="No audit events found" description="Try changing the filters or check back after a change has been recorded." /> : <>
        <div className="overflow-hidden rounded-2xl border border-base-300 bg-white shadow-card"><div className="overflow-x-auto"><table className="table table-sm"><thead><tr className="border-base-300 bg-base-200 text-[11px] uppercase tracking-wide text-slate-500"><th>When</th><th>Actor</th><th>Action</th><th>Record</th><th>Branch</th><th>Change</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} className="border-base-200 align-top hover:bg-base-200/50"><td className="min-w-36 whitespace-nowrap text-xs text-slate-600">{new Date(item.createdAt).toLocaleString()}</td><td className="min-w-44"><p className="text-xs font-semibold text-secondary">{item.actor.name}</p><p className="mt-0.5 text-[10px] text-slate-500">{item.role.toLowerCase()} · {item.actor.email}</p></td><td className="min-w-44"><p className="text-xs font-semibold text-secondary">{item.action}</p><span className="mt-1 inline-flex rounded-full bg-base-200 px-2 py-0.5 text-[10px] text-slate-600">{item.entity}</span></td><td className="max-w-40 break-all font-mono text-[10px] text-slate-500">{item.entityId}</td><td className="min-w-32 text-xs text-slate-600">{item.branch?.name ?? '—'}</td><td className="min-w-52"><details className="text-xs"><summary className="cursor-pointer font-medium text-primary">View state</summary><div className="mt-2 space-y-2"><StateBlock label="Before" value={item.previousState} /><StateBlock label="After" value={item.newState} /></div></details></td></tr>)}</tbody></table></div><div className="flex items-center justify-between border-t border-base-300 px-4 py-3"><p className="text-xs text-slate-500">Page {page} of {pages}</p><div className="flex gap-1"><button disabled={page <= 1} onClick={() => void load(page - 1, entity, action)} className="btn btn-ghost btn-xs btn-square" aria-label="Previous page"><ChevronLeft size={15} /></button><button disabled={page >= pages} onClick={() => void load(page + 1, entity, action)} className="btn btn-ghost btn-xs btn-square" aria-label="Next page"><ChevronRight size={15} /></button></div></div></div>
      </>}
    </div>
  </DashboardShell>;
}
function StateBlock({ label, value }: { label: string; value: unknown }) { return <div><p className="font-semibold text-slate-600">{label}</p><pre className="mt-1 max-h-36 overflow-auto rounded-lg bg-base-200 p-2 text-[10px] leading-4 text-slate-600">{value === null ? 'No recorded state' : JSON.stringify(value, null, 2)}</pre></div>; }
