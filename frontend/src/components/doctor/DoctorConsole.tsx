'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BellRing, Check, Clock3, LoaderCircle, Megaphone, RefreshCw, Save, Stethoscope, UserRound, UserRoundX } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ApiError, apiRequest } from '@/lib/api';
import { connectSocket } from '@/lib/socket';

interface DoctorProfile { id: string; branchId: string; department: string; specialty: string; schedule: Record<string, string[]> | null; isAvailable: boolean; emergency: 'NONE' | 'DELAYED' | 'LEAVE'; emergencyMessage: string | null; branch: { name: string; city: string }; user: { name: string } }
interface QueueEntry { id: string; serial: number; status: string; calledAt: string | null }
interface Appointment { id: string; patientId: string; appointmentDate: string; slotTime: string; status: string; patient: { id: string; name: string }; queueEntry: QueueEntry | null }
interface QueueSnapshot { currentSerial: number | null; waitingCount: number; estimatedWaitMinutes: number }
const today = () => new Date().toISOString().slice(0, 10);
const weekdays = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']] as const;

export function DoctorConsole() {
  const [doctor, setDoctor] = useState<DoctorProfile | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [queue, setQueue] = useState<QueueSnapshot | null>(null);
  const [schedule, setSchedule] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const date = today();

  const load = useCallback(async () => {
    const profile = await apiRequest<DoctorProfile>('/doctors/me');
    setDoctor(profile);
    const [items, snapshot] = await Promise.all([
      apiRequest<Appointment[]>(`/appointments?appointmentDate=${date}`),
      apiRequest<QueueSnapshot>(`/queue/doctor/${profile.id}?date=${date}`),
    ]);
    setAppointments(items);
    setQueue(snapshot);
    setMessage(profile.emergencyMessage ?? '');
    setSchedule(Object.fromEntries(weekdays.map(([key]) => [key, profile.schedule?.[key]?.join(', ') ?? ''])));
  }, [date]);

  useEffect(() => { let active = true; load().catch((error: unknown) => toast.error(error instanceof ApiError ? error.message : 'Could not load your schedule.')).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [load]);
  useEffect(() => {
    if (!doctor) return;
    const socket = connectSocket();
    socket.emit('queue:subscribe', { doctorId: doctor.id, branchId: doctor.branchId, date });
    const refresh = () => { void load(); };
    socket.on('queue:updated', refresh).on('queue:called', refresh).on('queue:completed', refresh).on('queue:no-show', refresh).on('doctor:schedule-updated', refresh).on('doctor:emergency', refresh);
    return () => { socket.off('queue:updated', refresh).off('queue:called', refresh).off('queue:completed', refresh).off('queue:no-show', refresh).off('doctor:schedule-updated', refresh).off('doctor:emergency', refresh); };
  }, [date, doctor, load]);

  const waiting = useMemo(() => appointments.filter((item) => item.queueEntry?.status === 'WAITING').sort((a, b) => (a.queueEntry?.serial ?? 0) - (b.queueEntry?.serial ?? 0)), [appointments]);
  const active = appointments.find((item) => item.queueEntry?.status === 'IN_CONSULTATION');

  async function callNext() {
    if (!doctor) return;
    setBusy('call');
    try { const result = await apiRequest<QueueEntry>(`/queue/doctor/${doctor.id}/call-next?date=${date}`, { method: 'POST' }); toast.success(`Serial ${result.serial} has been called.`); await load(); }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not call the next patient.'); }
    finally { setBusy(''); }
  }
  async function queueAction(entryId: string, action: 'complete' | 'no-show') {
    setBusy(entryId);
    try { await apiRequest(`/queue/entries/${entryId}/${action}`, { method: 'PATCH' }); toast.success(action === 'complete' ? 'Consultation completed.' : 'Patient marked no-show.'); await load(); }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not update this queue entry.'); }
    finally { setBusy(''); }
  }
  async function emergency(type: 'DELAYED' | 'LEAVE' | 'NONE') {
    if (!doctor) return;
    setBusy('alert');
    try { await apiRequest(`/doctors/${doctor.id}/emergency`, { method: 'POST', body: { type, message: type === 'NONE' ? undefined : message } }); toast.success(type === 'NONE' ? 'Schedule alert cleared.' : 'Patients and branch staff have been notified.'); await load(); }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not send the schedule update.'); }
    finally { setBusy(''); }
  }
  async function saveSchedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!doctor) return;
    const payload = Object.fromEntries(weekdays.map(([key]) => [key, schedule[key].split(',').map((time) => time.trim()).filter(Boolean)]));
    setBusy('schedule');
    try { await apiRequest(`/doctors/${doctor.id}/schedule`, { method: 'PATCH', body: { schedule: payload } }); toast.success('Weekly schedule saved.'); setScheduleOpen(false); await load(); }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not save this schedule.'); }
    finally { setBusy(''); }
  }

  return <DashboardShell allowedRoles={['DOCTOR']} title="Consultation console">
    {loading ? <div className="grid min-h-64 place-items-center"><LoaderCircle className="animate-spin text-primary" /></div> : !doctor ? <EmptyState icon={<UserRound size={19} />} title="Doctor profile unavailable" description="Your account is not linked to a doctor profile." /> : <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Waiting" value={queue?.waitingCount ?? 0} detail="patients in today’s queue" icon={<UserRound size={18} />} />
        <Metric label="In consultation" value={queue?.currentSerial ? `#${queue.currentSerial}` : '—'} detail={active?.patient.name ?? 'No active patient'} icon={<Stethoscope size={18} />} />
        <Metric label="Estimated wait" value={`${queue?.estimatedWaitMinutes ?? 0} min`} detail="based on remaining queue" icon={<Clock3 size={18} />} />
      </div>
      {doctor.emergency !== 'NONE' && <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950"><AlertTriangle size={19} className="mt-0.5 shrink-0 text-amber-700" /><div><p className="font-semibold">Current schedule notice</p><p className="mt-1 text-sm leading-6">{doctor.emergencyMessage || (doctor.emergency === 'LEAVE' ? 'You are currently marked unavailable.' : 'A delay notice is active.')}</p></div><StatusBadge status={doctor.emergency} /></div>}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
        <section className="rounded-2xl border border-base-300 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Today · {doctor.branch.name}</p><h2 className="mt-1 text-xl font-semibold text-secondary">Live queue</h2></div><button onClick={() => void load()} className="btn btn-ghost btn-sm btn-square" aria-label="Refresh queue"><RefreshCw size={16} /></button></div>
          {active ? <div className="mt-5 rounded-xl border border-primary/20 bg-primary/5 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Active consultation · Serial {active.queueEntry?.serial}</p><h3 className="mt-1 text-lg font-semibold text-secondary">{active.patient.name}</h3><p className="mt-1 text-sm text-slate-500">Booked for {active.slotTime}</p></div><StatusBadge status="IN_CONSULTATION" /></div><button onClick={() => active.queueEntry && void queueAction(active.queueEntry.id, 'complete')} disabled={busy === active.queueEntry?.id} className="btn btn-primary btn-sm mt-4 rounded-lg">{busy === active.queueEntry?.id ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}Complete consultation</button></div> : <div className="mt-5 rounded-xl border border-dashed border-base-300 p-4 text-sm text-slate-500">No patient is in consultation. Call the next patient when you are ready.</div>}
          <div className="mt-5 flex items-center justify-between gap-3"><h3 className="text-sm font-semibold text-secondary">Waiting room <span className="ml-1 text-slate-400">({waiting.length})</span></h3><button onClick={() => void callNext()} disabled={Boolean(active) || waiting.length === 0 || busy === 'call'} className="btn btn-primary btn-sm rounded-lg">{busy === 'call' ? <LoaderCircle size={15} className="animate-spin" /> : <BellRing size={15} />}Call next patient</button></div>
          <div className="mt-3 divide-y divide-base-200">{waiting.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div className="flex min-w-0 items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-base-200 text-xs font-bold text-secondary">{item.queueEntry?.serial}</span><div className="min-w-0"><p className="truncate text-sm font-semibold text-secondary">{item.patient.name}</p><p className="mt-0.5 text-xs text-slate-500">Appointment {item.slotTime}</p></div></div><button onClick={() => item.queueEntry && void queueAction(item.queueEntry.id, 'no-show')} disabled={busy === item.queueEntry?.id} className="btn btn-ghost btn-xs text-slate-500 hover:bg-rose-50 hover:text-rose-700"><UserRoundX size={14} />No-show</button></div>)}{waiting.length === 0 && <p className="py-6 text-center text-sm text-slate-500">The waiting list is clear.</p>}</div>
        </section>
        <div className="space-y-6">
          <section className="rounded-2xl border border-base-300 bg-white p-5 shadow-card sm:p-6"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700"><Megaphone size={18} /></span><div><h2 className="font-semibold text-secondary">Schedule update</h2><p className="mt-1 text-xs text-slate-500">Broadcast a delay or leave notice.</p></div></div><textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={300} rows={3} placeholder="Add a short note for patients and reception…" className="textarea textarea-bordered mt-4 w-full resize-none bg-white text-sm" /><div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => void emergency('DELAYED')} disabled={busy === 'alert'} className="btn btn-outline btn-sm rounded-lg border-amber-300 text-amber-800 hover:bg-amber-50"><AlertTriangle size={14} />Delay notice</button><button onClick={() => void emergency('LEAVE')} disabled={busy === 'alert'} className="btn btn-outline btn-sm rounded-lg border-rose-200 text-rose-700 hover:bg-rose-50">Mark leave</button></div>{doctor.emergency !== 'NONE' && <button onClick={() => void emergency('NONE')} disabled={busy === 'alert'} className="btn btn-ghost btn-xs mt-2 text-slate-500">Clear active notice</button>}</section>
          <section className="rounded-2xl border border-base-300 bg-white p-5 shadow-card sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold text-secondary">Weekly availability</h2><p className="mt-1 text-xs text-slate-500">{doctor.schedule ? 'Public booking follows these times.' : 'No weekly schedule has been set.'}</p></div><button onClick={() => setScheduleOpen((open) => !open)} className="btn btn-ghost btn-sm gap-1 text-primary"><Save size={15} />{scheduleOpen ? 'Close' : 'Edit'}</button></div>{scheduleOpen ? <form onSubmit={saveSchedule} className="mt-4 space-y-3">{weekdays.map(([key, label]) => <label key={key} className="grid grid-cols-[72px_1fr] items-center gap-2 text-xs font-medium text-slate-600"><span>{label}</span><input value={schedule[key] ?? ''} onChange={(event) => setSchedule((current) => ({ ...current, [key]: event.target.value }))} placeholder="09:00, 09:20, 09:40" className="input input-bordered input-sm w-full bg-white text-xs" /></label>)}<p className="text-[11px] text-slate-400">Enter 24-hour times separated by commas.</p><button disabled={busy === 'schedule'} className="btn btn-primary btn-sm w-full rounded-lg">{busy === 'schedule' ? <LoaderCircle size={15} className="animate-spin" /> : 'Save weekly hours'}</button></form> : <div className="mt-4 space-y-2">{weekdays.filter(([key]) => doctor.schedule?.[key]?.length).map(([key, label]) => <p key={key} className="flex justify-between gap-3 text-xs"><span className="font-medium text-slate-600">{label}</span><span className="text-right text-slate-500">{doctor.schedule?.[key]?.join(' · ')}</span></p>)}{!doctor.schedule && <p className="rounded-lg bg-base-200 p-3 text-xs leading-5 text-slate-500">Patients can choose the standard appointment times until you add weekly hours.</p>}</div>}</section>
        </div>
      </div>
    </div>}
  </DashboardShell>;
}

function Metric({ label, value, detail, icon }: { label: string; value: string | number; detail: string; icon: React.ReactNode }) {
  return <article className="rounded-2xl border border-base-300 bg-white p-4 shadow-card"><div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span><span className="text-primary">{icon}</span></div><p className="mt-2 text-2xl font-semibold tracking-tight text-secondary">{value}</p><p className="mt-1 truncate text-xs text-slate-500">{detail}</p></article>;
}
