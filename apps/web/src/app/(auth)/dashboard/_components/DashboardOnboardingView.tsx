import { ProfileCompletionForm } from '@/components/auth/ProfileCompletionForm';

interface DashboardOnboardingViewProps {
  initialFirstName: string;
  initialLastName: string;
  initialMobileNumber: string;
  onCancel: () => void;
}

export function DashboardOnboardingView(props: DashboardOnboardingViewProps) {
  return (
    <div className="container-mad max-w-xl px-4 pb-8 pt-24 sm:pb-12 sm:pt-28">
      <div className="rounded-3xl border border-border-subtle bg-surface-secondary p-5 sm:p-8">
        <ProfileCompletionForm {...props} />
      </div>
    </div>
  );
}
