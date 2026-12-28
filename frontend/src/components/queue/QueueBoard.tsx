'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Clock3, Expand, HeartPulse, LoaderCircle, MapPin, Radio, RefreshCw } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { connectSocket } from '@/lib/socket';

interface Branch { id: string; name: string; address: string; city: string }
interface Doctor { id: string; department: string; specialty: string; slotDuration: number; isAvailable: boolean; emergency: 'NONE' | 'DELAYED' | 'LEAVE'; emergencyMessage: string | null; user: { name: string } }
interface QueueState { doctorId: string; currentSerial: number | null; waitingCount: number; estimatedWaitMinutes: number; emergency: string; emergencyMessage: string | null; entries: { serial: number; status: string }[] }
const today = () => new Date().toISOString().slice(0, 10);

export function QueueBoard({ branchId }: { branchId: string }) {
  const [branch, setBranch] = useState<Branch | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [queues, setQueues] = useState<Record<string, QueueState>>({});
  const [now, setNow] = useState(new Date());
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const date = today();

  const load = useCallback(async () => {
    try {
      const [branches, doctorList] = await Promise.all([
        apiRequest<Branch[]>('/branches'),
        apiRequest<Doctor[]>(`/doctors?branchId=${encodeURIComponent(branchId)}&includeUnavailable=true`),
      ]);
      const selected = branches.find((item) => item.id === branchId) ?? null;
      if (!selected) { setError('This branch is not available.'); setBranch(null); setDoctors([]); return; }
      const todayQueues = await Promise.all(doctorList.map(async (doctor) => {
        try { return [doctor.id, await apiRequest<QueueState>(`/queue/doctor/${doctor.id}?date=${date}`)] as const; }
        catch { return [doctor.id, null] as const; }
      }));
      const next: Record<string, QueueState> = {};
      for (const [id, value] of todayQueues) if (value) next[id] = value;
      setBranch(selected); setDoctors(doctorList); setQueues(next); setError(''); setLastUpdated(new Date());
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Unable to connect to the queue service.');
    } finally { setLoading(false); }
  }, [branchId, date]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { setNow(new Date()); void load(); }, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const socket = connectSocket();
    const onConnect = () => { setConnected(true); socket.emit('queue:subscribe', { branchId }); for (const doctor of doctors) socket.emit('queue:subscribe', { doctorId: doctor.id, date, branchId }); };
    const onDisconnect = () => setConnected(false);
    const refresh = () => { void load(); };
    socket.on('connect', onConnect).on('disconnect', onDisconnect).on('queue:updated', refresh).on('queue:called', refresh).on('queue:completed', refresh).on('queue:no-show', refresh).on('doctor:emergency', refresh);
    if (socket.connected) onConnect();
    return () => { socket.off('connect', onConnect).off('disconnect', onDisconnect).off('queue:updated', refresh).off('queue:called', refresh).off('queue:completed', refresh).off('queue:no-show', refresh).off('doctor:emergency', refresh); };
  }, [branchId, date, doctors, load]);

  const totals = useMemo(() => Object.values(queues).reduce((sum, queue) => ({ waiting: sum.waiting + queue.waitingCount, current: sum.current + (queue.currentSerial === null ? 0 : 1) }), { waiting: 0, current: 0 }), [queues]);

  async function fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { /* Fullscreen may be disabled by the display browser. */ }
  }

  return <main className="min-h-screen bg-[#102a32] text-white">
    <header className="border-b border-white/10 bg-[#0b2027]">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
        <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-[#0f766e] text-white"><HeartPulse size={22} /></span><div><p className="text-lg font-semibold tracking-tight">MedQueue</p><p className="mt-0.5 text-xs text-slate-300">Waiting room · Live board</p></div></div>
        <div className="flex items-center gap-4 sm:gap-7"><div className="hidden text-right sm:block"><p className="text-xl font-semibold tabular-nums">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p><p className="mt-0.5 text-xs text-slate-300">{now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</p></div><span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${connected ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200' : 'border-amber-300/30 bg-amber-300/10 text-amber-100'}`}><Radio size={14} className={connected ? 'animate-pulse' : ''} />{connected ? 'Live' : 'Reconnecting'}</span><button onClick={() => void fullscreen()} className="btn btn-sm border-white/15 bg-white/5 text-white hover:bg-white/10" aria-label="Toggle full screen"><Expand size={15} /><span className="hidden sm:inline">Full screen</span></button></div>
      </div>
    </header>
    <section className="mx-auto max-w-[1600px] px-5 py-7 sm:px-8 lg:px-12 lg:py-9">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-sm text-teal-100/80"><MapPin size={15} />{branch?.city ?? 'Branch location'}</p><h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{branch?.name ?? 'Live queue board'}</h1><p className="mt-2 text-sm text-slate-300">{branch?.address}</p></div><div className="flex gap-3"><Summary label="Waiting" value={totals.waiting} /><Summary label="In consultation" value={totals.current} /></div></div>
      {loading ? <div className="grid min-h-[50vh] place-items-center"><div className="flex items-center gap-3 text-slate-300"><LoaderCircle className="animate-spin text-teal-300" />Loading live queues</div></div> : error ? <div className="rounded-2xl border border-amber-300/25 bg-amber-300/10 p-6 text-center text-amber-100"><p className="font-semibold">Queue board unavailable</p><p className="mt-2 text-sm">{error}</p><button onClick={() => void load()} className="btn btn-sm mt-4 border-white/20 bg-white/5 text-white"><RefreshCw size={14} />Retry</button></div> : doctors.length === 0 ? <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center"><Activity className="mx-auto text-teal-200" /><h2 className="mt-3 text-lg font-semibold">No doctor queues are listed</h2><p className="mt-1 text-sm text-slate-300">Please check with reception for today’s schedule.</p></div> : <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{doctors.map((doctor) => <DoctorTile key={doctor.id} doctor={doctor} queue={queues[doctor.id]} />)}</div>}
      <footer className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-slate-400"><span>Queue numbers are called in serial order. Please stay nearby.</span><span>Updated {lastUpdated ? lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}</span></footer>
    </section>
  </main>;
}

function DoctorTile({ doctor, queue }: { doctor: Doctor; queue?: QueueState }) {
  const current = queue?.currentSerial;
  const next = queue?.entries.find((entry) => entry.status === 'WAITING')?.serial;
  const absent = doctor.emergency === 'LEAVE' || !doctor.isAvailable;
  return <article className={`overflow-hidden rounded-2xl border bg-[#17353e] shadow-[0_14px_40px_rgba(0,0,0,0.14)] ${absent ? 'border-rose-200/25' : doctor.emergency === 'DELAYED' ? 'border-amber-200/30' : 'border-white/10'}`}>
    <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4"><div><h2 className="text-lg font-semibold">{doctor.user.name}</h2><p className="mt-1 text-xs text-slate-300">{doctor.department} · {doctor.specialty}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${absent ? 'bg-rose-300/15 text-rose-100' : doctor.emergency === 'DELAYED' ? 'bg-amber-300/15 text-amber-100' : 'bg-emerald-300/10 text-emerald-100'}`}>{absent ? 'Unavailable' : doctor.emergency === 'DELAYED' ? 'Delayed' : 'On schedule'}</span></div>
    {(doctor.emergency !== 'NONE' || queue?.emergencyMessage) && <div className={`border-b px-5 py-2.5 text-xs leading-5 ${doctor.emergency === 'DELAYED' ? 'border-amber-200/10 bg-amber-300/10 text-amber-100' : 'border-rose-200/10 bg-rose-300/10 text-rose-100'}`}>{doctor.emergencyMessage || queue?.emergencyMessage || (absent ? 'Doctor is currently unavailable.' : 'Schedule notice active.')}</div>}
    <div className="grid grid-cols-2 divide-x divide-white/10 px-2 py-5 text-center"><div className="px-2"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-100/70">Now serving</p><p className="mt-2 text-5xl font-bold tabular-nums tracking-tight text-white">{current === null || current === undefined ? '—' : String(current).padStart(2, '0')}</p></div><div className="px-2"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-300">Up next</p><p className="mt-2 text-5xl font-bold tabular-nums tracking-tight text-teal-100">{next === undefined ? '—' : String(next).padStart(2, '0')}</p></div></div>
    <div className="flex items-center justify-between border-t border-white/10 bg-[#112c34] px-5 py-3 text-xs"><span className="inline-flex items-center gap-2 text-slate-300"><Clock3 size={14} />Approx. wait</span><span className="font-semibold text-white">{queue?.estimatedWaitMinutes ?? 0} min</span><span className="rounded-full bg-white/10 px-2.5 py-1 font-semibold text-slate-100">{queue?.waitingCount ?? 0} waiting</span></div>
  </article>;
}
function Summary({ label, value }: { label: string; value: number }) { return <div className="min-w-24 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center"><p className="text-xl font-semibold tabular-nums">{value}</p><p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-300">{label}</p></div>; }
