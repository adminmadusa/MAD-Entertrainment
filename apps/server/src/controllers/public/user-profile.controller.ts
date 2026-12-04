import type { UpdateProfileInput } from '@mad/validations';
import { Request, Response } from 'express';

import { AppError } from '../../middleware/error.middleware';
import { UserModel } from '../../models/user.schema';
import { UploadService } from '../../services/admin/upload.service';
import { clearXsrfCookie } from '../../utils/cookie';
import {
  validateFilenameAndExtension,
  validateMagicBytes,
  generateSecureFilename,
  extractCloudinaryPublicId,
} from '../../utils/file-security';
import { logger } from '../../utils/logger';
import { formatCustomerProfile, getActiveCustomer, requiresOnboarding } from '../../utils/user';

async function removePhotoAsset(publicId: string | null | undefined) {
  if (!publicId) return;
  try {
    await UploadService.deleteImage(publicId);
  } catch (err) {
    logger.error({ err }, 'Failed to clean up a profile photo');
  }
}

export class UserProfileController {
  /**
   * Fetches the current logged in user details.
   */
  static async getMe(req: Request, res: Response): Promise<void> {
    const userId = req.user?.sub;
    if (!userId) throw AppError.unauthorized('Authentication required');

    const user = await getActiveCustomer(userId);

    res.status(200).json({
      success: true,
      data: {
        ...formatCustomerProfile(user),
        onboardingRequired: requiresOnboarding(user),
      },
    });
  }

  /**
   * Updates the authenticated user's profile details safely.
   */
  static async updateProfile(req: Request, res: Response): Promise<void> {
    const userId = req.user?.sub;
    if (!userId) throw AppError.unauthorized('Authentication required');

    const user = await getActiveCustomer(userId);

    const { firstName, lastName, mobileNumber }: UpdateProfileInput = req.body;
    user.firstName = firstName.trim();
    user.lastName = lastName.trim();
    user.mobileNumber = (mobileNumber && mobileNumber.trim() !== '') ? mobileNumber.trim() : undefined;
    user.name = `${user.firstName} ${user.lastName}`.trim();
    await user.save();

    res.status(200).json({
      success: true,
      data: formatCustomerProfile(user),
    });
  }

  /**
   * Uploads and updates the authenticated user's profile photo.
   */
  static async uploadProfilePhoto(req: Request, res: Response): Promise<void> {
    const userId = req.user?.sub;
    if (!userId) throw AppError.unauthorized('Authentication required');

    const user = await getActiveCustomer(userId);

    if (!req.file) throw AppError.badRequest('No image file provided');
    const { originalname, buffer, mimetype } = req.file;

    validateFilenameAndExtension(originalname);
    validateMagicBytes(buffer, mimetype);

    const previousPicture = user.picture;
    const result = await UploadService.uploadImageBuffer(buffer, generateSecureFilename(), 'profile-photos');
    try {
      const update = await UserModel.updateOne(
        { _id: user._id, isActive: true, picture: previousPicture ?? null },
        { $set: { picture: result.url } }
      );
      if (!update.matchedCount) throw AppError.conflict('Profile photo changed. Reload your profile and try again.');
    } catch (err) {
      await removePhotoAsset(result.publicId);
      throw err;
    }

    await removePhotoAsset(previousPicture && extractCloudinaryPublicId(previousPicture));
    res.status(200).json({ success: true, data: { picture: result.url } });
  }

  /**
   * Deletes the authenticated user's profile photo.
   */
  static async deleteProfilePhoto(req: Request, res: Response): Promise<void> {
    const userId = req.user?.sub;
    if (!userId) throw AppError.unauthorized('Authentication required');

    const user = await getActiveCustomer(userId);

    if (user.picture) {
      const update = await UserModel.updateOne(
        { _id: user._id, isActive: true, picture: user.picture },
        { $unset: { picture: 1 } }
      );
      if (!update.matchedCount) throw AppError.conflict('Profile photo changed. Reload your profile and try again.');
      await removePhotoAsset(extractCloudinaryPublicId(user.picture));
    }

    res.status(200).json({ success: true, message: 'Profile photo deleted successfully' });
  }

  /**
   * Permanently deletes the authenticated user's account and clears session cookies.
   */
  static async deleteAccount(req: Request, res: Response): Promise<void> {
    const userId = req.user?.sub;
    if (!userId) throw AppError.unauthorized('Authentication required');

    const user = await getActiveCustomer(userId);

    const { confirmation } = req.body;
    const confirmVal = confirmation?.trim().toLowerCase();
    if (confirmVal !== 'delete' && confirmVal !== user.email.trim().toLowerCase()) {
      throw AppError.badRequest('Please type "DELETE" or your email address to confirm account deletion');
    }

    const previousPicture = user.picture;

    user.isActive = false;
    user.isEmailVerified = false;
    user.name = 'Deleted User';
    user.firstName = 'Deleted';
    user.lastName = 'User';
    user.mobileNumber = undefined;
    user.picture = undefined;
    user.googleId = undefined;
    user.email = `deleted_${user._id}_${Date.now()}@deleted.madentertainments.net`;
    await user.save();
    await removePhotoAsset(previousPicture && extractCloudinaryPublicId(previousPicture));

    res.clearCookie('refreshToken');
    clearXsrfCookie(res);

    logger.info({ userId }, 'User account permanently deleted and anonymized');
    res.status(200).json({ success: true, message: 'Your account has been permanently deleted.' });
  }
}
