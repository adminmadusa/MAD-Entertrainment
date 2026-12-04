import { BookingStatus } from '@mad/shared';
import type { CustomerProfile } from '@mad/types';

import { AppError } from '../middleware/error.middleware';
import { UserModel, type IUser } from '../models/user.schema';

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

export async function getActiveCustomer(userId: string): Promise<IUser> {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) throw AppError.unauthorized('User is deactivated or does not exist');
  return user;
}

export function registeredCustomerBookingFilter(user: Pick<IUser, '_id' | 'email'>) {
  return {
    $or: [
      { userId: user._id },
      { userId: null, guestEmail: user.email.trim().toLowerCase(), status: BookingStatus.CONFIRMED },
    ],
  };
}
