'use client';

import { ProfileEditor } from '@/components/account/ProfileEditor';
import { useAuthModal } from '@/providers/AuthModalProvider';
import { useAuth } from '@/providers/AuthProvider';
import { Button, EmptyState } from '@mad/ui';
import { ShieldCheck } from '@mad/ui/icons';

export function DashboardAccountTab() {
  const { user } = useAuth();
  const { openAuthModal } = useAuthModal();

  if (user?.isEmailVerified) return <ProfileEditor />;

  return (
    <EmptyState
      title="Verify your email"
      description="Verify your email to view and manage your profile."
      icon={<ShieldCheck aria-hidden />}
      action={
        <Button
          className="min-h-11"
          onClick={() => openAuthModal({
            returnTo: '/dashboard?tab=account',
            initialEmail: user?.email,
            readonlyEmail: Boolean(user?.email),
            autoRequestOtp: Boolean(user?.email),
          })}
        >
          Verify email
        </Button>
      }
    />
  );
}
