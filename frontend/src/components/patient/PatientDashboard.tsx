'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Clock3, LoaderCircle, MapPin, RefreshCw, Stethoscope, X } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiRequest, ApiError } from '@/lib/api';
import { connectSocket } from '@/lib/socket';

interface Branch { id: string; name: string; city: string }
interface Doctor { id: string; department: string; specialty: string; slotDuration: number; schedule: Record<string, string[]> | null; emergency: 'NONE' | 'DELAYED' | 'LEAVE'; emergencyMessage: string | null; branch: Branch; user: { name: string } }
interface QueueEntry { id: string; serial: number; status: 'WAITING' | 'IN_CONSULTATION' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED'; calledAt?: string | null }
interface Appointment { id: string; doctorId: string; appointmentDate: string; slotTime: string; status: string; queueEntry: QueueEntry | null; doctor: Doctor }
interface PublicQueue { currentSerial: number | null; entries: { serial: number; status: string }[]; emergency: string; emergencyMessage: string | null; estimatedWaitMinutes: number }

const today = () => new Date().toISOString().slice(0, 10);
const timeChoices = ['09:00', '09:20', '09:40', '10:00', '10:20', '10:40', '11:00', '11:20', '11:40', '12:00', '13:00', '13:20', '13:40', '14:00', '14:20', '14:40', '15:00', '15:20', '15:40'];
const dayKey = (day: string) => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(`${day}T00:00:00`).getDay()];

export function PatientDashboard() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [queues, setQueues] = useState<Record<string, PublicQueue>>({});
  const [branchId, setBranchId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(today());
  const [slotTime, setSlotTime] = useState('09:00');
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);

  const loadAppointments = useCallback(async () => {
    const result = await apiRequest<Appointment[]>('/appointments');
    setAppointments(result);
    const pairs = [...new Map(result.filter((item) => item.status === 'CONFIRMED').map((item) => [`${item.doctorId}:${item.appointmentDate.slice(0, 10)}`, item])).values()];
    const summaries = await Promise.all(pairs.map(async (item) => {
      const day = item.appointmentDate.slice(0, 10);
      try { return [`${item.doctorId}:${day}`, await apiRequest<PublicQueue>(`/queue/doctor/${item.doctorId}?date=${day}`)] as const; }
      catch { return [`${item.doctorId}:${day}`, null] as const; }
    }));
    const nextQueues: Record<string, PublicQueue> = {};
    for (const [key, summary] of summaries) if (summary) nextQueues[key] = summary;
    setQueues(nextQueues);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest<Branch[]>('/branches'), apiRequest<Doctor[]>('/doctors'), loadAppointments()])
      .then(([items, list]) => { if (!active) return; setBranches(items); setBranchId(items[0]?.id ?? ''); setDoctors(list); setDoctorId(list[0]?.id ?? ''); })
      .catch((error: unknown) => toast.error(error instanceof ApiError ? error.message : 'Could not load your appointment workspace.'))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadAppointments]);

  const visibleDoctors = useMemo(() => branchId ? doctors.filter((doctor) => doctor.branch.id === branchId) : doctors, [branchId, doctors]);
  const selectedDoctor = doctors.find((doctor) => doctor.id === doctorId);
  const availableTimes = useMemo(() => {
    const schedule = selectedDoctor?.schedule as unknown as Record<string, string[]> | null | undefined;
    return schedule?.[dayKey(date)] ?? timeChoices;
  }, [date, selectedDoctor]);

  useEffect(() => {
    if (!availableTimes.includes(slotTime)) setSlotTime(availableTimes[0] ?? '09:00');
  }, [availableTimes, slotTime]);

  useEffect(() => {
    const socket = connectSocket();
    for (const appointment of appointments.filter((item) => item.status === 'CONFIRMED')) {
      socket.emit('queue:subscribe', { doctorId: appointment.doctorId, branchId: appointment.doctor.branch.id, date: appointment.appointmentDate.slice(0, 10) });
    }
    const refresh = () => { void loadAppointments(); };
    const alert = (message: { branchId?: string; message?: string | null; type?: string }) => {
      if (message.type === 'DELAYED' || message.type === 'LEAVE') toast.warning(message.message || 'Doctor schedule update');
      void loadAppointments();
    };
    socket.on('queue:updated', refresh).on('queue:called', refresh).on('queue:completed', refresh).on('queue:no-show', refresh).on('doctor:emergency', alert);
    return () => { socket.off('queue:updated', refresh).off('queue:called', refresh).off('queue:completed', refresh).off('queue:no-show', refresh).off('doctor:emergency', alert); };
  }, [appointments, loadAppointments]);

  async function book(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!doctorId) { toast.error('Choose a doctor first.'); return; }
    setBooking(true);
    try {
      await apiRequest('/appointments', { method: 'POST', body: { doctorId, appointmentDate: date, slotTime } });
      toast.success('Appointment booked. Your queue serial is ready.');
      await loadAppointments();
    } catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not book this appointment.'); }
    finally { setBooking(false); }
  }

  async function cancel(id: string) {
    try { await apiRequest(`/appointments/${id}`, { method: 'DELETE' }); toast.success('Appointment cancelled.'); await loadAppointments(); }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not cancel this appointment.'); }
  }

  return <DashboardShell allowedRoles={['PATIENT']} title="Your appointments">
    <div className="grid gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      <section className="rounded-2xl border border-base-300 bg-white p-5 shadow-card sm:p-6">
        <div className="mb-5 flex items-start gap-3"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><CalendarPlus size={19} /></span><div><h2 className="font-semibold text-secondary">Book a visit</h2><p className="mt-1 text-sm text-slate-500">Choose a branch, doctor, and open time.</p></div></div>
        {loading ? <div className="grid min-h-56 place-items-center"><LoaderCircle className="animate-spin text-primary" /></div> : doctors.length === 0 ? <EmptyState icon={<Stethoscope size={19} />} title="No doctors available" description="There are no available doctors to book right now." /> : <form onSubmit={book} className="space-y-4">
          <label className="form-control"><span className="label-text mb-1.5 font-medium text-secondary">Branch</span><select value={branchId} onChange={(event) => { setBranchId(event.target.value); const nextDoctor = doctors.find((item) => item.branch.id === event.target.value); setDoctorId(nextDoctor?.id ?? ''); }} className="select select-bordered w-full bg-white">{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} · {branch.city}</option>)}</select></label>
          <label className="form-control"><span className="label-text mb-1.5 font-medium text-secondary">Doctor</span><select value={doctorId} onChange={(event) => setDoctorId(event.target.value)} className="select select-bordered w-full bg-white">{visibleDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.user.name} · {doctor.department}</option>)}</select></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="form-control"><span className="label-text mb-1.5 font-medium text-secondary">Date</span><input type="date" min={today()} value={date} onChange={(event) => setDate(event.target.value)} className="input input-bordered w-full bg-white" /></label>
            <label className="form-control"><span className="label-text mb-1.5 font-medium text-secondary">Time</span><select value={slotTime} onChange={(event) => setSlotTime(event.target.value)} className="select select-bordered w-full bg-white">{availableTimes.map((time) => <option key={time} value={time}>{time}</option>)}</select></label>
          </div>
          {selectedDoctor?.emergency === 'DELAYED' && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><strong>Schedule update:</strong> {selectedDoctor.emergencyMessage || 'This doctor has reported a delay.'}</div>}
          <button type="submit" disabled={booking || !doctorId || availableTimes.length === 0} className="btn btn-primary mt-1 w-full rounded-xl">{booking ? <LoaderCircle size={17} className="animate-spin" /> : 'Confirm appointment'}</button>
        </form>}
      </section>
      <section>
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold text-secondary">Upcoming visits</h2><p className="mt-1 text-sm text-slate-500">Your serial and live progress stay here.</p></div><button onClick={() => void loadAppointments()} className="btn btn-ghost btn-sm btn-square text-slate-500" aria-label="Refresh appointments"><RefreshCw size={16} /></button></div>
        {loading ? <div className="grid min-h-56 place-items-center rounded-2xl border border-base-300 bg-white"><LoaderCircle className="animate-spin text-primary" /></div> : appointments.length === 0 ? <EmptyState icon={<CalendarPlus size={19} />} title="No appointments yet" description="Choose a doctor and time to make your first booking." /> : <div className="space-y-3">{appointments.map((appointment) => <AppointmentCard key={appointment.id} appointment={appointment} queue={queues[`${appointment.doctorId}:${appointment.appointmentDate.slice(0, 10)}`]} onCancel={cancel} />)}</div>}
      </section>
    </div>
  </DashboardShell>;
}

function AppointmentCard({ appointment, queue, onCancel }: { appointment: Appointment; queue?: PublicQueue; onCancel: (id: string) => void }) {
  const date = new Date(`${appointment.appointmentDate.slice(0, 10)}T00:00:00`);
  const ahead = appointment.queueEntry && queue ? queue.entries.filter((entry) => entry.status === 'WAITING' && entry.serial < appointment.queueEntry!.serial).length + (queue.currentSerial !== null && queue.currentSerial < appointment.queueEntry.serial ? 1 : 0) : null;
  const slotDate = date.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
  return <article className="rounded-2xl border border-base-300 bg-white p-4 shadow-card sm:p-5">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate font-semibold text-secondary">{appointment.doctor.user.name}</h3><p className="mt-1 text-sm text-slate-500">{appointment.doctor.department} · {appointment.doctor.branch.name}</p></div><StatusBadge status={appointment.queueEntry?.status ?? appointment.status} /></div>
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-base-200 pt-3 text-sm text-slate-600"><span className="inline-flex items-center gap-1.5"><Clock3 size={15} className="text-primary" />{slotDate} · {appointment.slotTime}</span>{appointment.queueEntry && <span className="font-semibold text-primary">Serial {appointment.queueEntry.serial}</span>}</div>
    {appointment.queueEntry?.status === 'WAITING' && <div className="mt-3 rounded-xl bg-base-200 px-3.5 py-3 text-sm"><p className="font-medium text-secondary">{ahead === null ? 'Queue is updating' : `${ahead} patients ahead of you`}</p><p className="mt-0.5 text-xs text-slate-500">Estimated wait: {ahead === null ? '—' : `${ahead * appointment.doctor.slotDuration} min`}{queue?.currentSerial ? ` · Now seeing serial ${queue.currentSerial}` : ''}</p></div>}
    {appointment.doctor.emergency !== 'NONE' && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-900"><strong>Doctor update:</strong> {appointment.doctor.emergencyMessage || (appointment.doctor.emergency === 'LEAVE' ? 'The doctor is unavailable.' : 'The doctor has reported a delay.')}</div>}
    {appointment.status === 'CONFIRMED' && <button onClick={() => onCancel(appointment.id)} className="btn btn-ghost btn-xs mt-3 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><X size={14} />Cancel appointment</button>}
    {appointment.queueEntry?.status === 'COMPLETED' && <p className="mt-3 text-xs text-emerald-700">Your visit is complete. Thank you for choosing MedQueue.</p>}
  </article>;
}
