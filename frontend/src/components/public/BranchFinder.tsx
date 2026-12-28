'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, LoaderCircle, MapPin, Stethoscope } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';

interface Branch { id: string; name: string; address: string; city: string }
interface Doctor { id: string; department: string; specialty: string; user: { name: string } }

export function BranchFinder() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [branchId, setBranchId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<Branch[]>('/branches')
      .then((items) => { setBranches(items); setBranchId(items[0]?.id ?? ''); })
      .catch((cause: unknown) => setError(cause instanceof ApiError ? cause.message : 'Could not load branches.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!branchId) { setDoctors([]); return; }
    let active = true;
    apiRequest<Doctor[]>(`/doctors?branchId=${encodeURIComponent(branchId)}`)
      .then((items) => { if (active) setDoctors(items); })
      .catch(() => { if (active) setDoctors([]); });
    return () => { active = false; };
  }, [branchId]);

  return <div className="rounded-2xl border border-base-300 bg-white p-5 shadow-card sm:p-7">
    <div className="flex items-start justify-between gap-4 border-b border-base-300 pb-5">
      <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Find care</p><h2 className="mt-1.5 text-xl font-semibold tracking-tight text-secondary">Start with a location</h2></div>
      <span className="rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary">{branches.length || '—'} branches</span>
    </div>
    {loading ? <div className="flex min-h-44 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin text-primary" />Loading nearby branches</div> : error ? <p className="py-8 text-sm text-slate-500">{error}</p> : branches.length === 0 ? <p className="py-8 text-sm text-slate-500">No branches are available at the moment.</p> : <>
      <label className="form-control mt-5">
        <span className="mb-1.5 text-xs font-medium text-slate-500">Branch</span>
        <select value={branchId} onChange={(event) => setBranchId(event.target.value)} className="select select-bordered w-full bg-white text-sm">
          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name} · {branch.city}</option>)}
        </select>
      </label>
      <div className="mt-4 space-y-2.5">
        {doctors.length ? doctors.map((doctor) => <article key={doctor.id} className="rounded-xl border border-base-300 bg-white px-4 py-3">
          <div className="flex items-start gap-3"><span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-base-200 text-primary"><Stethoscope size={17} /></span><div className="min-w-0"><h3 className="font-semibold text-secondary">{doctor.user.name}</h3><p className="mt-0.5 text-sm text-slate-500">{doctor.department} · {doctor.specialty}</p></div></div>
          <Link href={`/register?doctorId=${encodeURIComponent(doctor.id)}`} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">Choose doctor <ArrowRight size={14} /></Link>
        </article>) : <div className="rounded-xl border border-dashed border-base-300 px-4 py-5 text-sm text-slate-500"><MapPin size={16} className="mr-2 inline text-primary" />No doctors are listed for this branch.</div>}
      </div>
      <Link href="/register" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-teal-800">Create an account to book <ArrowRight size={16} /></Link>
    </>}
  </div>;
}
