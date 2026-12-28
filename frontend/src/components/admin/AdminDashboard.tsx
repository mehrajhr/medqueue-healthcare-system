'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Building2, CirclePlus, LoaderCircle, MapPin, Stethoscope, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApiError, apiRequest } from '@/lib/api';

interface Branch { id: string; name: string; address: string; city: string; phone: string | null }
interface Doctor { id: string; department: string; specialty: string; branch: { id: string; name: string; city: string }; user: { name: string; email: string } }
interface Appointment { id: string; doctorId: string; status: string; queueEntry: { status: string } | null }
const today = () => new Date().toISOString().slice(0, 10);

export function AdminDashboard() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<'branch' | 'doctor' | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [branchList, doctorList, bookingList] = await Promise.all([
      apiRequest<Branch[]>('/branches'),
      apiRequest<Doctor[]>('/doctors'),
      apiRequest<Appointment[]>(`/appointments?appointmentDate=${today()}`),
    ]);
    setBranches(branchList);
    setDoctors(doctorList);
    setAppointments(bookingList);
  }, []);
  useEffect(() => { let active = true; load().catch((error: unknown) => toast.error(error instanceof ApiError ? error.message : 'Could not load the admin overview.')).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [load]);

  const waiting = appointments.filter((item) => item.queueEntry?.status === 'WAITING').length;
  const active = appointments.filter((item) => item.queueEntry?.status === 'IN_CONSULTATION').length;
  const doctorsByBranch = useMemo(() => branches.map((branch) => ({ ...branch, doctors: doctors.filter((doctor) => doctor.branch.id === branch.id) })), [branches, doctors]);

  async function createBranch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest('/branches', { method: 'POST', body: { name: form.get('name'), address: form.get('address'), city: form.get('city'), phone: form.get('phone') || undefined } });
      toast.success('Branch created.'); setDialog(null); await load();
    } catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not create this branch.'); }
    finally { setSaving(false); }
  }
  async function createDoctor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest('/doctors', { method: 'POST', body: { name: form.get('name'), email: form.get('email'), password: form.get('password'), branchId: form.get('branchId'), department: form.get('department'), specialty: form.get('specialty') } });
      toast.success('Doctor profile created.'); setDialog(null); await load();
    } catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not create this doctor.'); }
    finally { setSaving(false); }
  }

  return <DashboardShell allowedRoles={['ADMIN']} title="Admin overview">
    {loading ? <div className="grid min-h-64 place-items-center"><LoaderCircle className="animate-spin text-primary" /></div> : <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-slate-500">Multi-branch operations</p><h2 className="mt-1 text-xl font-semibold text-secondary">A clear view of care today.</h2></div><div className="flex gap-2"><button onClick={() => setDialog('branch')} className="btn btn-outline btn-sm rounded-lg border-base-300 bg-white text-secondary"><CirclePlus size={15} />Add branch</button><button onClick={() => setDialog('doctor')} disabled={branches.length === 0} className="btn btn-primary btn-sm rounded-lg"><CirclePlus size={15} />Add doctor</button></div></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Branches" value={branches.length} detail="active care locations" icon={<Building2 size={18} />} /><Metric label="Doctors" value={doctors.length} detail="currently available" icon={<Stethoscope size={18} />} /><Metric label="Appointments" value={appointments.length} detail="scheduled for today" icon={<UsersRound size={18} />} /><Metric label="Live queue" value={waiting + active} detail={`${waiting} waiting · ${active} in consultation`} icon={<Activity size={18} />} /></div>
      <section><div className="mb-3"><h2 className="font-semibold text-secondary">Branches and care teams</h2><p className="mt-1 text-sm text-slate-500">Available doctors grouped by location.</p></div>{doctorsByBranch.length ? <div className="grid gap-4 lg:grid-cols-2">{doctorsByBranch.map((branch) => <article key={branch.id} className="rounded-2xl border border-base-300 bg-white p-5 shadow-card"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-secondary">{branch.name}</h3><p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500"><MapPin size={13} />{branch.address} · {branch.city}</p></div><span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">{branch.doctors.length} doctors</span></div><div className="mt-4 divide-y divide-base-200">{branch.doctors.map((doctor) => <div key={doctor.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-medium text-secondary">{doctor.user.name}</p><p className="mt-0.5 text-xs text-slate-500">{doctor.department} · {doctor.specialty}</p></div><span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800">Available</span></div>)}{branch.doctors.length === 0 && <p className="py-5 text-sm text-slate-500">No available doctors at this branch.</p>}</div></article>)}</div> : <EmptyState icon={<Building2 size={19} />} title="No branches yet" description="Add a branch to begin building your care network." action={<button onClick={() => setDialog('branch')} className="btn btn-primary btn-sm rounded-lg">Add first branch</button>} />}</section>
      {dialog && <AdminDialog title={dialog === 'branch' ? 'Create branch' : 'Add doctor'} onClose={() => setDialog(null)}>
        {dialog === 'branch' ? <form onSubmit={createBranch} className="space-y-3"><TextField name="name" label="Branch name" required /><TextField name="address" label="Street address" required /><div className="grid grid-cols-2 gap-3"><TextField name="city" label="City" required /><TextField name="phone" label="Phone" /></div><ModalActions saving={saving} submit="Create branch" /></form> : <form onSubmit={createDoctor} className="space-y-3"><TextField name="name" label="Doctor name" required /><TextField name="email" label="Email address" type="email" required /><TextField name="password" label="Temporary password" type="password" required minLength={10} /><label className="form-control"><span className="label-text mb-1 text-xs font-medium">Branch</span><select name="branchId" required className="select select-bordered select-sm bg-white">{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><div className="grid grid-cols-2 gap-3"><TextField name="department" label="Department" required /><TextField name="specialty" label="Specialty" required /></div><ModalActions saving={saving} submit="Create doctor" /></form>}
      </AdminDialog>}
    </div>}
  </DashboardShell>;
}

function Metric({ label, value, detail, icon }: { label: string; value: number; detail: string; icon: React.ReactNode }) { return <article className="rounded-2xl border border-base-300 bg-white p-4 shadow-card"><div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span><span className="text-primary">{icon}</span></div><p className="mt-2 text-2xl font-semibold text-secondary">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>; }
function AdminDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) { return <div role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }} className="fixed inset-0 z-40 grid place-items-center bg-slate-900/35 p-4"><section role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-lg rounded-2xl border border-base-300 bg-white p-5 shadow-xl sm:p-6"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold text-secondary">{title}</h2><button onClick={onClose} className="btn btn-ghost btn-sm btn-square" aria-label="Close dialog">×</button></div>{children}</section></div>; }
function TextField({ name, label, type = 'text', required, minLength }: { name: string; label: string; type?: string; required?: boolean; minLength?: number }) { return <label className="form-control"><span className="label-text mb-1 text-xs font-medium">{label}</span><input name={name} type={type} required={required} minLength={minLength} className="input input-bordered input-sm bg-white" /></label>; }
function ModalActions({ saving, submit }: { saving: boolean; submit: string }) { return <div className="mt-5 flex justify-end"><button disabled={saving} className="btn btn-primary btn-sm rounded-lg">{saving ? <LoaderCircle size={15} className="animate-spin" /> : submit}</button></div>; }
