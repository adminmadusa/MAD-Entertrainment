'use client';

import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';

import { extractApiError } from '@/lib/api/client';
import { publicUpdateProfile } from '@/lib/api/public.service';
import { mapZodErrorToFields } from '@/lib/validation/mapZodError';
import { useAuth } from '@/providers/AuthProvider';
import type { CustomerProfile } from '@mad/types';
import { Button, Alert, FormField, Input } from '@mad/ui';
import { updateProfileSchema, normalizePhone, type UpdateProfileInput } from '@mad/validations';

interface ProfileCompletionFormProps {
  mode?: 'onboarding' | 'edit';
  initialFirstName?: string;
  initialLastName?: string;
  initialMobileNumber?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function ProfileCompletionForm({
  mode = 'onboarding',
  initialFirstName = '',
  initialLastName = '',
  initialMobileNumber = '',
  onSuccess,
  onCancel,
}: ProfileCompletionFormProps) {
  const { updateUser, setOnboardingRequired } = useAuth();
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [mobileNumber, setMobileNumber] = useState(initialMobileNumber);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof UpdateProfileInput, string>>>({});
  const [onboardError, setOnboardError] = useState('');

  const updateProfileMutation = useMutation<CustomerProfile, Error, UpdateProfileInput>({
    mutationFn: (payload) => publicUpdateProfile(payload),
    onSuccess: (updatedUser) => {
      updateUser(updatedUser);
      if (mode === 'onboarding') {
        setOnboardingRequired(false);
      }
      setOnboardError('');
      if (onSuccess) {
        onSuccess();
      }
    },
    onError: (err) => {
      const apiErr = extractApiError(err);
      setOnboardError(apiErr.message || 'Account details completion failed. Please try again.');
    },
  });

  const isPending = updateProfileMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setOnboardError('');

    // 1. Normalize
    const cleanedData = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      mobileNumber: normalizePhone(mobileNumber),
    };

    // 2. Validate using Zod schema
    const result = updateProfileSchema.safeParse(cleanedData);
    if (!result.success) {
      const errors = mapZodErrorToFields(result.error);
      setFieldErrors(errors);
      const firstField = Object.keys(errors)[0];
      if (firstField) document.getElementById(firstField)?.focus();
      return;
    }

    // 3. Submit
    updateProfileMutation.mutate(result.data);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
          {mode === 'edit' ? 'Update Profile' : 'Complete Your Account Details'}
        </h2>
        <p className="text-sm text-text-secondary">
          {mode === 'edit'
            ? 'Update your personal and contact details below.'
            : 'Please provide your name to complete your account registration.'}
        </p>
      </div>

      {onboardError && (
        <Alert variant="danger" className="animate-in fade-in duration-300">
          {onboardError}
        </Alert>
      )}

      <div className="space-y-3 sm:space-y-4">
        <FormField label="First Name" htmlFor="firstName" error={fieldErrors.firstName} required>
          <Input
            id="firstName"
            autoFocus={mode === 'edit'}
            type="text"
            required
            autoComplete="given-name"
            disabled={isPending}
            enterKeyHint="next"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </FormField>

        <FormField label="Last Name" htmlFor="lastName" error={fieldErrors.lastName} required>
          <Input
            id="lastName"
            type="text"
            required
            autoComplete="family-name"
            disabled={isPending}
            enterKeyHint="next"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </FormField>

        <FormField label="Mobile Number" htmlFor="mobileNumber" error={fieldErrors.mobileNumber} hint="Optional. Include the country code.">
          <Input
            id="mobileNumber"
            type="tel"
            autoComplete="tel"
            disabled={isPending}
            enterKeyHint="done"
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
          />
        </FormField>
      </div>

      <div className="pt-2">
        {mode === 'edit' ? (
          <div className="flex flex-col-reverse sm:flex-row items-center gap-3">
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isPending}
                className="w-full sm:w-auto px-6 py-3 rounded-xl border border-white/10 text-white hover:bg-white/5 font-semibold text-xs min-h-[44px]"
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              className="w-full sm:flex-1 py-3 rounded-xl font-bold tracking-wide shadow-lg shadow-accent-purple/20 hover:shadow-accent-purple/40 active:scale-95 transition-all duration-200 min-h-[44px]"
              disabled={isPending}
              isLoading={isPending}
            >
              Save Changes
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              className="py-3.5 rounded-xl font-bold tracking-wide shadow-lg shadow-accent-purple/20 hover:shadow-accent-purple/40 active:scale-95 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-purple focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              disabled={isPending}
              isLoading={isPending}
            >
              Continue
            </Button>

            {onCancel && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={isPending}
                  className="text-xs text-text-muted hover:text-white transition-colors duration-200 py-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-purple rounded-md px-1"
                >
                  Cancel and Log Out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
