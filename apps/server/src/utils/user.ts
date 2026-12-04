import type { CustomerProfile } from '@mad/types';

import type { IUser } from '../models/user.schema';

export function formatCustomerProfile(user: IUser): CustomerProfile {
  const mobileNumber = user.mobileNumber ?? '';
  return {
    userId: String(user._id),
    email: user.email,
    name: user.name,
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    mobileNumber,
    phone: mobileNumber,
    picture: user.picture,
    isEmailVerified: Boolean(user.isEmailVerified),
    isGuest: false,
  };
}

export function requiresOnboarding(user: { firstName?: string; lastName?: string }): boolean {
  return !user.firstName?.trim() || !user.lastName?.trim();
}
