import type { ReactNode } from 'react';
export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-base-300 bg-white px-5 py-10 text-center">
    <span className="grid size-11 place-items-center rounded-xl bg-base-200 text-primary">{icon}</span>
    <h3 className="mt-3 font-semibold text-secondary">{title}</h3>
    <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>;
}
