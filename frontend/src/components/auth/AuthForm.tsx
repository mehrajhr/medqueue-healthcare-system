'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ArrowRight, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api';
import { dashboardPath, signIn, signUp } from '@/lib/auth';

const loginSchema = z.object({ email: z.string().trim().email('Enter a valid email.').transform((value) => value.toLowerCase()), password: z.string().min(1, 'Enter your password.') });
const registerSchema = loginSchema.extend({ name: z.string().trim().min(2, 'Enter your full name.').max(100), phone: z.union([z.literal(''), z.string().trim().min(7, 'Enter a valid phone number.').max(24)]).optional(), password: z.string().min(10, 'Use at least 10 characters.') });
type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === 'register';
  const loginForm = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const registerForm = useForm<RegisterValues>({ resolver: zodResolver(registerSchema), defaultValues: { name: '', email: '', password: '', phone: '' } });

  async function submit(values: LoginValues | RegisterValues) {
    setSubmitting(true);
    try {
      const user = isRegister
        ? await signUp({ ...(values as RegisterValues), phone: (values as RegisterValues).phone?.trim() || undefined })
        : await signIn(values as LoginValues);
      toast.success(isRegister ? 'Your account is ready.' : `Welcome back, ${user.name.split(' ')[0]}.`);
      router.replace(dashboardPath(user.role));
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return <form onSubmit={isRegister ? registerForm.handleSubmit(submit) : loginForm.handleSubmit(submit)} className="space-y-4" noValidate>
    {isRegister && <Field label="Full name" icon={<UserRound size={17} />} error={registerForm.formState.errors.name?.message}>
      <input {...registerForm.register('name')} autoComplete="name" placeholder="Your name" className="input input-bordered w-full bg-white pl-10" />
    </Field>}
    <Field label="Email address" icon={<Mail size={17} />} error={isRegister ? registerForm.formState.errors.email?.message : loginForm.formState.errors.email?.message}>
      <input {...(isRegister ? registerForm.register('email') : loginForm.register('email'))} type="email" autoComplete="email" placeholder="you@example.com" className="input input-bordered w-full bg-white pl-10" />
    </Field>
    {isRegister && <Field label="Phone number (optional)" icon={<span className="text-xs font-semibold">+880</span>} error={registerForm.formState.errors.phone?.message}>
      <input {...registerForm.register('phone')} type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" className="input input-bordered w-full bg-white pl-10" />
    </Field>}
    <Field label="Password" icon={<LockKeyhole size={17} />} error={isRegister ? registerForm.formState.errors.password?.message : loginForm.formState.errors.password?.message}>
      <input {...(isRegister ? registerForm.register('password') : loginForm.register('password'))} type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder={isRegister ? 'At least 10 characters' : 'Your password'} className="input input-bordered w-full bg-white pl-10" />
    </Field>
    <button type="submit" disabled={submitting} className="btn btn-primary mt-2 w-full rounded-xl">
      {submitting ? <LoaderCircle size={17} className="animate-spin" /> : <>{isRegister ? 'Create patient account' : 'Sign in'} <ArrowRight size={17} /></>}
    </button>
    <p className="pt-1 text-center text-sm text-slate-500">
      {isRegister ? 'Already have an account? ' : 'New to MedQueue? '}
      <Link href={isRegister ? '/login' : '/register'} className="font-semibold text-primary hover:underline">{isRegister ? 'Sign in' : 'Create an account'}</Link>
    </p>
  </form>;
}

function Field({ label, icon, error, children }: { label: string; icon: React.ReactNode; error?: string; children: React.ReactNode }) {
  return <label className="form-control block">
    <span className="mb-1.5 block text-sm font-medium text-secondary">{label}</span>
    <span className="relative block">{children}<span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span></span>
    {error && <span role="alert" className="mt-1.5 text-xs text-error">{error}</span>}
  </label>;
}
