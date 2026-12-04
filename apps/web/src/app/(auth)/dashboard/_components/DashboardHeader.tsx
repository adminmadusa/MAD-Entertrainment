import { Ticket } from '@mad/ui/icons';

interface DashboardHeaderProps {
  firstName?: string;
}

export function DashboardHeader({ firstName }: DashboardHeaderProps) {
  return (
    <header className="flex items-center gap-4 border-b border-border-subtle pb-5 sm:gap-5 sm:pb-7">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-link sm:size-14">
        <Ticket aria-hidden size={24} />
      </span>
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-bold tracking-tight text-text-primary sm:text-4xl">My Dashboard</h1>
        {firstName && <p className="mt-1 break-words text-sm text-text-secondary">Welcome back, {firstName}</p>}
      </div>
    </header>
  );
}
