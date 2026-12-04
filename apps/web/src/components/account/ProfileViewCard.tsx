'use client';

import React, { useRef, useState } from 'react';

import { extractApiError } from '@/lib/api/client';
import { publicUploadProfilePhoto, publicDeleteProfilePhoto } from '@/lib/api/public.service';
import { useAuthModal } from '@/providers/AuthModalProvider';
import { useAuth } from '@/providers/AuthProvider';
import type { AuthUser } from '@/types/auth';
import { Button, Modal } from '@mad/ui';
import { UPLOAD_CONSTANTS } from '@mad/validations';

import { DeleteAccountModal } from './DeleteAccountModal';

interface ProfileViewCardProps {
  user: AuthUser | null;
  onEditClick: () => void;
}

export function ProfileViewCard({ user, onEditClick }: ProfileViewCardProps) {
  const userName = user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Account User';
  const userPhone = user?.mobileNumber || user?.phone || 'Not Provided';
  const userEmail = user?.email || 'N/A';

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isRemovePhotoOpen, setIsRemovePhotoOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { updateUser } = useAuth();
  const { openAuthModal } = useAuthModal();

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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
            <div className="relative group">
              <button
                type="button"
                disabled={isUploading}
                onClick={handlePhotoClick}
                aria-label="Change profile photo"
                className="w-16 h-16 rounded-full overflow-hidden border border-white/10 focus:outline-none focus:ring-2 focus:ring-accent-purple relative flex items-center justify-center transition-all duration-300 hover:opacity-90 active:scale-95 disabled:opacity-50"
              >
                {user?.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.picture}
                    alt={userName}
                    width={64}
                    height={64}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-brand flex items-center justify-center text-white text-2xl font-black shadow-glow-sm select-none">
                    {userName.charAt(0).toUpperCase()}
                  </div>
                )}
                {isUploading ? (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-300">
                    <span className="text-[10px] text-white font-bold uppercase tracking-wider text-center px-1">Change</span>
                  </div>
                )}
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept={UPLOAD_CONSTANTS.ALLOWED_MIME_TYPES.join(',')}
                className="hidden"
              />
            </div>
            {user?.picture && !isUploading && (
              <button
                type="button"
                onClick={() => setIsRemovePhotoOpen(true)}
                className="text-[11px] font-medium text-text-muted hover:text-red-400 transition-colors min-h-11 flex items-center justify-center pt-0.5"
              >
                Remove photo
              </button>
            )}
          </div>

          <div className="pt-1">
            <h2 className="text-white font-bold text-xl">Account Details</h2>
            <p className="text-text-secondary text-xs mt-1">Manage your account details and linked contact information</p>
            {errorMsg && <p className="text-red-400 text-[10px] font-semibold mt-1" role="alert">⚠️ {errorMsg}</p>}
          </div>
        </div>
        <div className="flex-shrink-0">
          <Button
            type="button"
            onClick={onEditClick}
            variant="outline"
            className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold rounded-xl border border-white/10 text-white hover:bg-white/5 active:scale-95 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-purple focus-visible:ring-offset-2 focus-visible:ring-offset-background min-h-[44px] min-w-[120px]"
          >
            Edit Profile
          </Button>
        </div>
      </div>

      <div className="border-t border-white/5 pt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
          <span className="text-[10px] text-text-muted uppercase tracking-wider block font-semibold">First Name</span>
          <span className="text-white font-bold block text-sm">{user?.firstName || '—'}</span>
        </div>
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
          <span className="text-[10px] text-text-muted uppercase tracking-wider block font-semibold">Last Name</span>
          <span className="text-white font-bold block text-sm">{user?.lastName || '—'}</span>
        </div>
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[10px] text-text-muted uppercase tracking-wider block font-semibold">Email Address</span>
            {!user?.isEmailVerified && (
              <button
                type="button"
                onClick={() =>
                  openAuthModal({
                    returnTo: '/dashboard?tab=account',
                    initialEmail: user?.email,
                    readonlyEmail: true,
                    autoRequestOtp: true,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-amber-300 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded-full transition-all cursor-pointer shadow-sm active:scale-95 min-h-[28px]"
              >
                <span>⚠️</span>
                <span>Verify with OTP</span>
              </button>
            )}
          </div>
          <span className="text-white font-bold block text-sm break-all">{userEmail}</span>
        </div>
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
          <span className="text-[10px] text-text-muted uppercase tracking-wider block font-semibold">Phone Number</span>
          <span className="text-white font-bold block text-sm">{userPhone}</span>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="border-t border-red-500/20 pt-6 mt-8">
        <div className="p-5 rounded-2xl bg-red-950/10 border border-red-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-red-400 flex items-center gap-2">
              <span>⚠️</span>
              <span>Danger Zone</span>
            </h3>
            <p className="text-text-secondary text-xs leading-relaxed max-w-md">
              Permanently delete your account, authentication credentials, and personal profile data. This action cannot be undone.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsDeleteModalOpen(true)}
            className="w-full sm:w-auto px-4 py-2 text-xs font-bold rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50 active:scale-95 transition-all duration-200 min-h-[40px] shrink-0"
          >
            Delete Account...
          </Button>
        </div>
      </div>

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
