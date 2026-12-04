import { Alert } from '@mad/ui';

interface DashboardAlertsProps {
  errorMsg?: string;
  infoMsg?: string;
}

export function DashboardAlerts({ errorMsg, infoMsg }: DashboardAlertsProps) {
  return (
    <>
      {errorMsg && <Alert variant="danger">{errorMsg}</Alert>}
      {infoMsg && <p role="status" className="rounded-xl border border-border-subtle bg-surface-secondary p-4 text-sm text-text-primary">{infoMsg}</p>}
    </>
  );
}
