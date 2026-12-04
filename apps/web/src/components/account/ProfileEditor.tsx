'use client';

import { useEffect, useRef, useState } from 'react';

import { useAuth } from '@/providers/AuthProvider';

import { ProfileCompletionForm } from '../auth/ProfileCompletionForm';
import { ProfileViewCard } from './ProfileViewCard';

export function ProfileEditor() {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (!isEditing && restoreFocus.current) {
      editButtonRef.current?.focus();
      restoreFocus.current = false;
    }
  }, [isEditing]);

  if (isEditing) {
    return (
      <section className="max-w-2xl rounded-3xl border border-border-subtle bg-surface-secondary p-5 sm:p-8">
        <ProfileCompletionForm
          mode="edit"
          initialFirstName={user?.firstName || ''}
          initialLastName={user?.lastName || ''}
          initialMobileNumber={user?.mobileNumber || ''}
          onSuccess={() => { setSaved(true); setIsEditing(false); }}
          onCancel={() => setIsEditing(false)}
        />
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {saved && <p role="status" className="text-sm text-text-secondary">Profile updated.</p>}
      <ProfileViewCard user={user} editButtonRef={editButtonRef} onEditClick={() => {
        restoreFocus.current = true;
        setSaved(false);
        setIsEditing(true);
      }} />
    </div>
  );
}
