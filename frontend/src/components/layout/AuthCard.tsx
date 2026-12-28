import Link from 'next/link';
import { ArrowLeft, HeartPulse } from 'lucide-react';
import { AuthForm } from '@/components/auth/AuthForm';

export function AuthCard({ mode }: { mode: 'login' | 'register' }) {
  const register = mode === 'register';
  return <main className="grid min-h-screen bg-base-200 lg:grid-cols-[0.9fr_1.1fr]">
    <section className="relative hidden overflow-hidden bg-primary p-12 text-primary-content lg:flex lg:flex-col lg:justify-between">
      <Link href="/" className="inline-flex items-center gap-3 font-semibold"><span className="grid size-10 place-items-center rounded-xl bg-white/15"><HeartPulse size={21} /></span>MedQueue</Link>
      <div className="relative z-10 max-w-md pb-10">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-white/75">A more considered visit</p>
        <h1 className="text-4xl font-semibold leading-tight tracking-[-0.035em]">Know where to go. Know when you’re up.</h1>
        <p className="mt-5 leading-7 text-white/80">Appointments and live queue updates, with the time and details you need in one place.</p>
      </div>
      <div aria-hidden="true" className="absolute -bottom-32 -right-24 size-[27rem] rounded-full border border-white/15" />
      <div aria-hidden="true" className="absolute -bottom-20 -right-12 size-[19rem] rounded-full border border-white/15" />
      <p className="text-xs text-white/65">Healthcare scheduling for real life.</p>
    </section>
    <section className="flex items-center justify-center px-5 py-12 sm:px-8">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-secondary"><ArrowLeft size={16} />Back to home</Link>
        <div className="rounded-2xl border border-base-300 bg-white p-6 shadow-card sm:p-8">
          <div className="mb-7">
            <span className="mb-4 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><HeartPulse size={22} /></span>
            <h2 className="text-2xl font-semibold tracking-tight text-secondary">{register ? 'Create your account' : 'Welcome back'}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{register ? 'Set up a patient account to find a doctor and book a time.' : 'Sign in to see your appointments and live queue.'}</p>
          </div>
          <AuthForm mode={mode} />
        </div>
        <p className="mt-6 text-center text-xs leading-5 text-slate-500">Your account information is used to manage appointments and queue updates.</p>
      </div>
    </section>
  </main>;
}
