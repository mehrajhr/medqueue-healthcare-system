import Link from 'next/link';
import { ArrowRight, Clock3, MapPin, ShieldCheck } from 'lucide-react';
import { BranchFinder } from '@/components/public/BranchFinder';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-base-200">
      <header className="border-b border-base-300 bg-base-100">
        <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="MedQueue home">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-sm font-bold tracking-tight text-primary-content">M</span>
            <span className="text-lg font-semibold tracking-tight text-secondary">MedQueue</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/login" className="btn btn-ghost btn-sm rounded-lg px-4 text-secondary">Sign in</Link>
            <Link href="/register" className="btn btn-primary btn-sm rounded-lg px-4">Create account</Link>
          </div>
        </div>
      </header>
      <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-16 lg:pt-24">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-white px-3 py-1.5 text-xs font-medium text-primary"><ShieldCheck size={15} strokeWidth={2} />Care that respects your time</div>
          <h1 className="max-w-xl text-4xl font-semibold leading-[1.1] tracking-[-0.045em] text-secondary sm:text-5xl lg:text-[3.55rem]">A calmer way to get the care you need.</h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">Find a nearby clinic, choose a doctor, and follow your appointment as the queue moves.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/register" className="btn btn-primary rounded-xl px-5">Book an appointment <ArrowRight size={17} /></Link>
            <Link href="/login" className="btn btn-outline rounded-xl border-base-300 bg-white px-5 text-secondary hover:border-secondary hover:bg-base-100">View my appointments</Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-600">
            <span className="inline-flex items-center gap-2"><MapPin size={16} className="text-primary" />Multiple local branches</span>
            <span className="inline-flex items-center gap-2"><Clock3 size={16} className="text-primary" />Live queue updates</span>
          </div>
        </div>
        <BranchFinder />
      </section>
      <footer className="border-t border-base-300 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>MedQueue · Appointments and live queues, made clearer.</span><span>For urgent medical needs, contact local emergency services.</span>
        </div>
      </footer>
    </main>
  );
}
