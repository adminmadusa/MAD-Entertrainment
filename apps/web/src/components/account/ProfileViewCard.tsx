'use client';

import React, { useRef, useState, type Ref } from 'react';

import { extractApiError } from '@/lib/api/client';
import { publicUploadProfilePhoto, publicDeleteProfilePhoto } from '@/lib/api/public.service';
import { useAuth } from '@/providers/AuthProvider';
import type { AuthUser } from '@/types/auth';
import { Alert, Badge, Button, Modal } from '@mad/ui';
import { Camera, Pencil, ShieldCheck } from '@mad/ui/icons';
import { UPLOAD_CONSTANTS } from '@mad/validations';

import { DeleteAccountModal } from './DeleteAccountModal';

interface ProfileViewCardProps {
  user: AuthUser | null;
  onEditClick: () => void;
  editButtonRef: Ref<HTMLButtonElement>;
}

export function ProfileViewCard({ user, onEditClick, editButtonRef }: ProfileViewCardProps) {
  const userName = user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Your profile';
  const userPhone = user?.mobileNumber || user?.phone || 'Not added';
  const userEmail = user?.email || 'Not available';

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isRemovePhotoOpen, setIsRemovePhotoOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { updateUser } = useAuth();

  const handlePhotoClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.currentTarget.value = '';

    if (file.size > UPLOAD_CONSTANTS.MAX_FILE_SIZE_BYTES) {
      setErrorMsg(`Choose an image up to ${UPLOAD_CONSTANTS.MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB.`);
      return;
    }

    setIsUploading(true);
    setErrorMsg('');
    try {
      const data = await publicUploadProfilePhoto(file);
      updateUser({ picture: data.picture });
    } catch (err: unknown) {
      const apiErr = extractApiError(err);
      setErrorMsg(apiErr.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeletePhoto = async () => {
    setIsRemovePhotoOpen(false);
    setIsUploading(true);
    setErrorMsg('');
    try {
      await publicDeleteProfilePhoto();
      updateUser({ picture: undefined });
    } catch (err: unknown) {
      const apiErr = extractApiError(err);
      setErrorMsg(apiErr.message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <section aria-labelledby="profile-heading" className="overflow-hidden rounded-3xl border border-border-subtle bg-surface-secondary">
        <div className="border-b border-border-subtle bg-gradient-to-br from-primary/15 to-transparent p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-primary/15 text-xl font-bold text-link">
                {user?.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.picture} alt="" width={64} height={64} className="size-full object-cover" />
                ) : userName.trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 space-y-2">
                <h2 id="profile-heading" className="break-words text-xl font-bold tracking-tight sm:text-2xl">{userName}</h2>
                {user?.isEmailVerified && (
                  <Badge variant="success" size="sm"><ShieldCheck size={14} aria-hidden /> Email verified</Badge>
                )}
              </div>
            </div>
            <Button ref={editButtonRef} onClick={onEditClick} variant="secondary" className="min-h-11">
              <Pencil size={16} aria-hidden /> Edit profile
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handlePhotoClick} disabled={isUploading} className="min-h-11">
              <Camera size={16} aria-hidden /> {isUploading ? 'Updating photo…' : 'Change photo'}
            </Button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept={UPLOAD_CONSTANTS.ALLOWED_MIME_TYPES.join(',')}
              className="hidden"
            />
            {user?.picture && (
              <Button variant="ghost" onClick={() => setIsRemovePhotoOpen(true)} disabled={isUploading} className="min-h-11">
                Remove photo
              </Button>
            )}
          </div>
          {isUploading && <p role="status" className="mt-3 text-sm text-text-secondary">Updating profile photo…</p>}
          {errorMsg && <Alert variant="danger" className="mt-3">{errorMsg}</Alert>}
        </div>

        <div className="p-5 sm:p-8">
          <h3 className="text-base font-semibold">Personal details</h3>
          <dl className="mt-4 grid gap-y-0 sm:grid-cols-2 sm:gap-x-8">
            {[
              { label: 'First name', value: user?.firstName || 'Not added' },
              { label: 'Last name', value: user?.lastName || 'Not added' },
              { label: 'Email address', value: userEmail },
              { label: 'Mobile number', value: userPhone },
            ].map(({ label, value }) => (
              <div key={label} className="min-w-0 border-t border-border-subtle py-3">
                <dt className="text-sm text-text-secondary">{label}</dt>
                <dd className="mt-1 break-words text-sm font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {user?.email && (
        <section aria-labelledby="account-settings-heading" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle p-5 sm:px-8">
          <div>
            <h3 id="account-settings-heading" className="font-semibold">Account settings</h3>
            <p className="mt-1 text-sm text-text-secondary">Permanently close your account and remove your profile details.</p>
          </div>
          <Button variant="outline" onClick={() => setIsDeleteModalOpen(true)} className="min-h-11 text-error">
            Delete account
          </Button>
        </section>
      )}

      <Modal
        isOpen={isRemovePhotoOpen}
        onClose={() => setIsRemovePhotoOpen(false)}
        showCloseButton
        closeOnBackdropClick
        ariaLabelledBy="remove-profile-photo-title"
      >
        <div className="space-y-4 p-6">
          <h3 id="remove-profile-photo-title" className="text-lg font-semibold">Remove profile photo?</h3>
          <p className="text-sm text-text-secondary">Your initials will appear in its place.</p>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="outline" className="min-h-11" onClick={() => setIsRemovePhotoOpen(false)}>Cancel</Button>
            <Button variant="danger" className="min-h-11" onClick={handleDeletePhoto}>Remove photo</Button>
          </div>
        </div>
      </Modal>

      {user?.email && (
        <DeleteAccountModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          userEmail={user.email}
        />
      )}
    </div>
  );
}
