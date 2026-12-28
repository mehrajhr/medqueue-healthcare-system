'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight, BellRing, Check, Clock3, LoaderCircle, MonitorUp, RefreshCw, UserRound, UserRoundX, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ApiError, apiRequest } from '@/lib/api';
import { getCurrentUser } from '@/lib/auth';
import { connectSocket } from '@/lib/socket';

interface Branch { id: string; name: string; city: string }
interface Doctor { id: string; department: string; specialty: string; slotDuration: number; emergency: string; emergencyMessage: string | null; branch: Branch; user: { name: string } }
interface Entry { id: string; serial: number; status: string; calledAt: string | null }
interface Appointment { id: string; doctorId: string; patient: { id: string; name: string }; appointmentDate: string; slotTime: string; status: string; queueEntry: Entry | null; doctor: { id: string; department: string; user: { name: string }; branch: Branch } }
interface QueueSnapshot { currentSerial: number | null; waitingCount: number; estimatedWaitMinutes: number; emergency: string; emergencyMessage: string | null; entries: Entry[] }
interface AuditItem { id: string; action: string; entity: string; createdAt: string; role: string; actor: { name: string }; newState: unknown }
const today = () => new Date().toISOString().slice(0, 10);
const times = ['09:00', '09:20', '09:40', '10:00', '10:20', '10:40', '11:00', '11:20', '11:40', '12:00', '13:00', '13:20', '13:40', '14:00', '14:20', '14:40', '15:00', '15:20', '15:40'];

export function ReceptionistPanel() {
  const [branch, setBranch] = useState<Branch | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [queues, setQueues] = useState<Record<string, QueueSnapshot>>({});
  const [audit, setAudit] = useState<AuditItem[]>([]);
  const [patientEmail, setPatientEmail] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(today());
  const [slotTime, setSlotTime] = useState('09:00');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const user = await getCurrentUser();
    if (!user.branchId) throw new ApiError('This receptionist account has no assigned branch.', 403, 'BRANCH_REQUIRED');
    const [branches, doctorList, appointmentsToday, auditResponse] = await Promise.all([
      apiRequest<Branch[]>('/branches'),
      apiRequest<Doctor[]>(`/doctors?branchId=${user.branchId}`),
      apiRequest<Appointment[]>(`/appointments?appointmentDate=${today()}`),
      apiRequest<{ items: AuditItem[] }>('/audit?limit=8'),
    ]);
    const ownBranch = branches.find((item) => item.id === user.branchId) ?? null;
    setBranch(ownBranch);
    setDoctors(doctorList);
    setDoctorId((current) => current || doctorList[0]?.id || '');
    setAppointments(appointmentsToday);
    setAudit(auditResponse.items);
    const snapshots = await Promise.all(doctorList.map(async (doctor) => {
      try { return [doctor.id, await apiRequest<QueueSnapshot>(`/queue/doctor/${doctor.id}?date=${today()}`)] as const; }
      catch { return [doctor.id, null] as const; }
    }));
    const nextQueues: Record<string, QueueSnapshot> = {};
    for (const [id, value] of snapshots) if (value) nextQueues[id] = value;
    setQueues(nextQueues);
  }, []);

  useEffect(() => { let active = true; load().catch((error: unknown) => toast.error(error instanceof ApiError ? error.message : 'Could not load this branch workspace.')).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [load]);
  useEffect(() => {
    if (!branch) return;
    const socket = connectSocket();
    socket.emit('queue:subscribe', { branchId: branch.id });
    for (const doctor of doctors) socket.emit('queue:subscribe', { doctorId: doctor.id, branchId: branch.id, date: today() });
    const refresh = () => { void load(); };
    socket.on('queue:updated', refresh).on('queue:called', refresh).on('queue:completed', refresh).on('queue:no-show', refresh).on('doctor:emergency', refresh);
    return () => { socket.off('queue:updated', refresh).off('queue:called', refresh).off('queue:completed', refresh).off('queue:no-show', refresh).off('doctor:emergency', refresh); };
  }, [branch, doctors, load]);

  const totalWaiting = Object.values(queues).reduce((count, queue) => count + queue.waitingCount, 0);
  const totalActive = Object.values(queues).filter((queue) => queue.currentSerial !== null).length;

  async function walkIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('walk-in');
    try { await apiRequest('/appointments/walk-in', { method: 'POST', body: { patientEmail, doctorId, appointmentDate: date, slotTime } }); toast.success('Walk-in appointment added to the live queue.'); setPatientEmail(''); await load(); }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not book this walk-in.'); }
    finally { setBusy(''); }
  }
  async function callNext(id: string) {
    setBusy(`call:${id}`);
    try { const entry = await apiRequest<Entry>(`/queue/doctor/${id}/call-next?date=${today()}`, { method: 'POST' }); toast.success(`Called serial ${entry.serial}.`); await load(); }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not call the next patient.'); }
    finally { setBusy(''); }
  }
  async function queueAction(entryId: string, action: 'complete' | 'no-show') {
    setBusy(entryId);
    try { await apiRequest(`/queue/entries/${entryId}/${action}`, { method: 'PATCH' }); toast.success(action === 'complete' ? 'Consultation completed.' : 'Patient marked no-show.'); await load(); }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not update this queue entry.'); }
    finally { setBusy(''); }
  }

  return <DashboardShell allowedRoles={['RECEPTIONIST', 'ADMIN']} title="Branch operations">
    {loading ? <div className="grid min-h-64 place-items-center"><LoaderCircle className="animate-spin text-primary" /></div> : <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-slate-500">{branch?.city ?? 'Branch'} · {new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}</p><h2 className="mt-1 text-xl font-semibold text-secondary">{branch?.name ?? 'Branch queue overview'}</h2></div><Link href={`/queue-board/${branch?.id ?? ''}`} target="_blank" className="btn btn-outline btn-sm rounded-lg border-base-300 bg-white text-secondary"><MonitorUp size={16} />Open waiting-room board<ArrowUpRight size={14} /></Link></div>
      <div className="grid gap-3 sm:grid-cols-3"><Metric label="Appointments today" value={appointments.length} detail="confirmed visits and walk-ins" icon={<UserPlus size={18} />} /><Metric label="Waiting now" value={totalWaiting} detail="across available doctors" icon={<Clock3 size={18} />} /><Metric label="In consultation" value={totalActive} detail="active doctor sessions" icon={<Activity size={18} />} /></div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="space-y-4"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-secondary">Doctor queues</h2><p className="mt-1 text-sm text-slate-500">Live queue controls for this branch.</p></div><button onClick={() => void load()} aria-label="Refresh overview" className="btn btn-ghost btn-sm btn-square"><RefreshCw size={16} /></button></div>
          {doctors.length ? doctors.map((doctor) => <DoctorQueue key={doctor.id} doctor={doctor} queue={queues[doctor.id]} appointments={appointments.filter((item) => item.doctorId === doctor.id)} busy={busy} onCall={() => void callNext(doctor.id)} onAction={queueAction} />) : <EmptyState icon={<UserRound size={19} />} title="No active doctors" description="There are no available doctors listed for this branch right now." />}
        </section>
        <aside className="space-y-5">
          <section className="rounded-2xl border border-base-300 bg-white p-5 shadow-card"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><UserPlus size={17} /></span><div><h2 className="font-semibold text-secondary">Walk-in booking</h2><p className="mt-0.5 text-xs text-slate-500">Add an existing patient to today’s queue.</p></div></div>
            <form onSubmit={walkIn} className="mt-4 space-y-3"><label className="form-control"><span className="label-text mb-1 text-xs font-medium">Patient email</span><input required type="email" value={patientEmail} onChange={(event) => setPatientEmail(event.target.value)} placeholder="patient@example.com" className="input input-bordered input-sm w-full bg-white" /></label><label className="form-control"><span className="label-text mb-1 text-xs font-medium">Doctor</span><select required value={doctorId} onChange={(event) => setDoctorId(event.target.value)} className="select select-bordered select-sm w-full bg-white">{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.user.name} · {doctor.department}</option>)}</select></label><div className="grid grid-cols-2 gap-2"><label className="form-control"><span className="label-text mb-1 text-xs font-medium">Date</span><input required type="date" min={today()} value={date} onChange={(event) => setDate(event.target.value)} className="input input-bordered input-sm w-full bg-white" /></label><label className="form-control"><span className="label-text mb-1 text-xs font-medium">Time</span><select value={slotTime} onChange={(event) => setSlotTime(event.target.value)} className="select select-bordered select-sm w-full bg-white">{times.map((time) => <option key={time}>{time}</option>)}</select></label></div><button disabled={!doctorId || busy === 'walk-in'} className="btn btn-primary btn-sm w-full rounded-lg">{busy === 'walk-in' ? <LoaderCircle size={15} className="animate-spin" /> : 'Add walk-in appointment'}</button></form>
          </section>
          <section className="rounded-2xl border border-base-300 bg-white p-5 shadow-card"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold text-secondary">Recent activity</h2><p className="mt-1 text-xs text-slate-500">Audit events for this branch.</p></div><Link href="/admin/audit" className="text-xs font-semibold text-primary">View all</Link></div>{audit.length ? <div className="space-y-3">{audit.slice(0, 6).map((item) => <div key={item.id} className="border-l-2 border-primary/25 pl-3"><p className="text-xs font-medium text-secondary">{formatAction(item.action)}</p><p className="mt-0.5 text-[11px] text-slate-500">{item.actor.name} · {relativeTime(item.createdAt)}</p></div>)}</div> : <p className="py-5 text-center text-xs text-slate-500">No recent activity.</p>}</section>
        </aside>
      </div>
    </div>}
  </DashboardShell>;
}

function DoctorQueue({ doctor, queue, appointments, busy, onCall, onAction }: { doctor: Doctor; queue?: QueueSnapshot; appointments: Appointment[]; busy: string; onCall: () => void; onAction: (id: string, action: 'complete' | 'no-show') => void }) {
  const active = appointments.find((item) => item.queueEntry?.status === 'IN_CONSULTATION');
  const waiting = appointments.filter((item) => item.queueEntry?.status === 'WAITING').sort((a, b) => (a.queueEntry?.serial ?? 0) - (b.queueEntry?.serial ?? 0));
  return <article className="rounded-2xl border border-base-300 bg-white p-4 shadow-card sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-secondary">{doctor.user.name}</h3><p className="mt-1 text-xs text-slate-500">{doctor.department} · {doctor.branch.name}</p></div><div className="flex items-center gap-2"><StatusBadge status={doctor.emergency} /><span className="rounded-full bg-base-200 px-2.5 py-1 text-[11px] font-semibold text-secondary">{queue?.waitingCount ?? 0} waiting</span></div></div>
    {doctor.emergency !== 'NONE' && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{doctor.emergencyMessage || 'Doctor schedule update active.'}</p>}
    {active && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary/5 p-3"><div><p className="text-[10px] font-semibold uppercase tracking-wide text-primary">Now in consultation · serial {active.queueEntry?.serial}</p><p className="mt-1 text-sm font-semibold text-secondary">{active.patient.name}</p></div><button disabled={busy === active.queueEntry?.id} onClick={() => active.queueEntry && onAction(active.queueEntry.id, 'complete')} className="btn btn-primary btn-xs rounded-lg">{busy === active.queueEntry?.id ? <LoaderCircle size={13} className="animate-spin" /> : <Check size={13} />}Complete</button></div>}
    <div className="mt-4 flex items-center justify-between"><p className="text-xs font-semibold text-slate-600">Waiting list · {waiting.length}</p><button disabled={Boolean(active) || waiting.length === 0 || busy === `call:${doctor.id}`} onClick={onCall} className="btn btn-outline btn-xs rounded-lg border-primary/30 text-primary">{busy === `call:${doctor.id}` ? <LoaderCircle size={13} className="animate-spin" /> : <BellRing size={13} />}Call next</button></div>
    {waiting.slice(0, 4).map((item) => <div key={item.id} className="mt-2 flex items-center justify-between gap-2 border-t border-base-200 pt-2"><div className="flex min-w-0 items-center gap-2"><span className="grid size-7 place-items-center rounded-full bg-base-200 text-[10px] font-bold text-secondary">{item.queueEntry?.serial}</span><div className="min-w-0"><p className="truncate text-xs font-medium text-secondary">{item.patient.name}</p><p className="text-[10px] text-slate-500">{item.slotTime}</p></div></div><button onClick={() => item.queueEntry && onAction(item.queueEntry.id, 'no-show')} disabled={busy === item.queueEntry?.id} className="btn btn-ghost btn-xs px-2 text-slate-500 hover:text-rose-700"><UserRoundX size={13} />No-show</button></div>)}
  </article>;
}
function Metric({ label, value, detail, icon }: { label: string; value: string | number; detail: string; icon: React.ReactNode }) { return <article className="rounded-2xl border border-base-300 bg-white p-4 shadow-card"><div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span><span className="text-primary">{icon}</span></div><p className="mt-2 text-2xl font-semibold text-secondary">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>; }
function formatAction(action: string) { return action.replaceAll('_', ' ').replaceAll('.', ' · '); }
function relativeTime(value: string) { const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000)); return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`; }
