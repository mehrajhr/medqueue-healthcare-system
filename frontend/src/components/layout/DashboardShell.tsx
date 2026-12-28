'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Activity, CalendarDays, ClipboardList, HeartPulse, LayoutDashboard, LogOut, LoaderCircle, Stethoscope, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api';
import { dashboardPath, getCurrentUser, signOut, type UserAccount, type UserRole } from '@/lib/auth';

const navItems: Record<UserRole, { href: string; label: string; icon: typeof LayoutDashboard }[]> = {
  PATIENT: [{ href: '/patient', label: 'Appointments', icon: CalendarDays }],
  DOCTOR: [{ href: '/doctor', label: 'Consultation', icon: Stethoscope }],
  RECEPTIONIST: [{ href: '/receptionist', label: 'Branch queue', icon: UsersRound }, { href: '/admin/audit', label: 'Audit feed', icon: ClipboardList }],
  ADMIN: [{ href: '/admin', label: 'Overview', icon: LayoutDashboard }, { href: '/admin/audit', label: 'Audit logs', icon: ClipboardList }],
};

export function DashboardShell({ allowedRoles, title, children }: { allowedRoles: UserRole[]; title: string; children: ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    getCurrentUser().then((account) => {
      if (!active) return;
      if (!allowedRoles.includes(account.role)) { router.replace(dashboardPath(account.role)); return; }
      setUser(account);
    }).catch((error: unknown) => {
      if (!active) return;
      toast.error(error instanceof ApiError ? error.message : 'Please sign in to continue.');
      router.replace('/login');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [allowedRoles, router]);

  async function handleSignOut() {
    await signOut().catch(() => undefined);
    router.replace('/login');
  }

  const items = user ? navItems[user.role] : [];
  return <div className="min-h-screen bg-base-200">
    <header className="sticky top-0 z-20 border-b border-base-300 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-5 px-4 sm:px-6">
        <Link href={user ? dashboardPath(user.role) : '/'} className="flex shrink-0 items-center gap-2.5"><span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-content"><HeartPulse size={19} /></span><span className="font-semibold tracking-tight text-secondary">MedQueue</span></Link>
        <div className="hidden min-w-0 flex-1 items-center gap-1 md:flex">
          {items.map((item) => { const Icon = item.icon; return <Link key={item.href} href={item.href} aria-current={pathname === item.href ? 'page' : undefined} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${pathname === item.href ? 'bg-primary/10 text-primary' : 'text-slate-600 hover:bg-base-200 hover:text-secondary'}`}><Icon size={16} />{item.label}</Link>; })}
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <div className="hidden text-right sm:block"><p className="truncate text-sm font-semibold text-secondary">{user?.name ?? 'Loading account'}</p><p className="text-[11px] capitalize text-slate-500">{user?.role.toLowerCase()}</p></div>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-base-200 text-sm font-semibold text-primary">{user?.name.slice(0, 1).toUpperCase() ?? '·'}</span>
          <button onClick={handleSignOut} className="btn btn-ghost btn-sm btn-square text-slate-500" aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto border-t border-base-200 px-4 py-2 md:hidden">
        {items.map((item) => { const Icon = item.icon; return <Link key={item.href} href={item.href} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${pathname === item.href ? 'bg-primary/10 text-primary' : 'text-slate-600'}`}><Icon size={15} />{item.label}</Link>; })}
      </div>
    </header>
    <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
      {loading ? <div className="grid min-h-[50vh] place-items-center"><div className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="animate-spin text-primary" size={18} />Loading your workspace</div></div> : user ? <><div className="mb-7"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{title}</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-secondary sm:text-3xl">{title}</h1></div>{children}</> : null}
    </main>
    <footer className="mx-auto max-w-7xl px-4 pb-7 text-xs text-slate-400 sm:px-6">MedQueue · Your care, clearly in view.</footer>
  </div>;
}
