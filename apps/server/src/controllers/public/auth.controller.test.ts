import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserModel } from '../../models/user.schema';
import { AuthService } from '../../services/public/auth.service';
import { AuthController } from './auth.controller';

vi.mock('../../models/user.schema', () => ({
  UserModel: {
    findById: vi.fn(),
    updateOne: vi.fn(),
  },
}));

vi.mock('../../services/admin/upload.service', () => ({
  UploadService: {
    uploadImageBuffer: vi.fn(),
    deleteImage: vi.fn(),
  },
}));

vi.mock('../../services/public/auth.service', () => ({
  AuthService: {
    verifyMagicLinkOrOTP: vi.fn(),
    verifyGoogleToken: vi.fn(),
  },
}));

vi.mock('../../config/env', () => ({
  getEnv: vi.fn(() => ({
    NODE_ENV: 'test',
    JWT_SECRET: 'test_jwt_secret_with_32_characters_long_minimum',
    ALLOWED_ORIGINS: 'http://localhost:3000',
  })),
}));

vi.mock('../../utils/logger', () => ({
  logger: {
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

const mockRequest = (payload: { user?: any; body?: any } = {}) => {
  return {
    user: payload.user || { sub: 'user-123' },
    body: payload.body || {},
  } as any;
};

const mockResponse = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.cookie = vi.fn().mockReturnValue(res);
  res.clearCookie = vi.fn().mockReturnValue(res);
  return res;
};

describe('Public Auth Controller - Profile Management Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getMe', () => {
    it('returns enhanced and backward-compatible fields for an active user', async () => {
      const mockUser = {
        _id: 'user-123',
        email: 'buyer@gmail.com',
        name: 'John Doe',
        firstName: 'John',
        lastName: 'Doe',
        mobileNumber: '+919876543210',
        picture: 'https://lh3.googleusercontent.com/a/photo',
        isActive: true,
      };

      vi.mocked(UserModel.findById).mockResolvedValue(mockUser as any);

      const req = mockRequest();
      const res = mockResponse();

      await AuthController.getMe(req, res);

      expect(UserModel.findById).toHaveBeenCalledWith('user-123');
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          userId: 'user-123',
          email: 'buyer@gmail.com',
          name: 'John Doe',
          firstName: 'John',
          lastName: 'Doe',
          mobileNumber: '+919876543210',
          phone: '+919876543210', // Response alias only
          picture: 'https://lh3.googleusercontent.com/a/photo',
          isEmailVerified: false,
          isGuest: false,
          onboardingRequired: false,
        },
      });
    });

    it('falls back to empty string for missing profile fields in getMe response', async () => {
      const mockUser = {
        _id: 'user-123',
        email: 'buyer@gmail.com',
        isActive: true,
        // No firstName, lastName, or mobileNumber stored
      };

      vi.mocked(UserModel.findById).mockResolvedValue(mockUser as any);

      const req = mockRequest();
      const res = mockResponse();

      await AuthController.getMe(req, res);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          userId: 'user-123',
          email: 'buyer@gmail.com',
          name: undefined,
          firstName: '',
          lastName: '',
          mobileNumber: '',
          phone: '',
          picture: undefined,
          isEmailVerified: false,
          isGuest: false,
          onboardingRequired: true,
        },
      });
    });

    it('throws unauthorized error if user is not found or deactivated', async () => {
      vi.mocked(UserModel.findById).mockResolvedValue(null);

      const req = mockRequest();
      const res = mockResponse();

      await expect(AuthController.getMe(req, res)).rejects.toThrow(
        expect.objectContaining({
          statusCode: 401,
          message: 'User is deactivated or does not exist',
        })
      );
    });
  });

  describe('updateProfile', () => {
    it('safely updates allowed profile fields, ignores name inputs, recalculates name programmatically, and persists to DB', async () => {
      const mockUser = {
        _id: 'user-123',
        email: 'buyer@gmail.com',
        name: 'Ada Lovelace',
        firstName: 'Ada',
        lastName: 'Lovelace',
        mobileNumber: '+918888888888',
        isEmailVerified: true,
        isActive: true,
        save: vi.fn(),
      };

      vi.mocked(UserModel.findById).mockResolvedValue(mockUser as any);

      const req = mockRequest({
        body: {
          firstName: '  AdaNew  ',
          lastName: '  LovelaceNew  ',
          mobileNumber: '  +14155552671  ',
          // Immutable fields sent by client
          email: 'attacker@gmail.com',
          googleId: 'google-attacker-id',
          name: 'Direct Edit Attacker',
        },
      });
      const res = mockResponse();

      await AuthController.updateProfile(req, res);

      // Verify DB entity state
      expect(mockUser.firstName).toBe('AdaNew');
      expect(mockUser.lastName).toBe('LovelaceNew');
      expect(mockUser.mobileNumber).toBe('+14155552671');
      expect(mockUser.email).toBe('buyer@gmail.com'); // Unmodified
      expect(mockUser.name).toBe('AdaNew LovelaceNew'); // Programmatically derived
      expect(mockUser.save).toHaveBeenCalled();

      // Verify response structure matches enriched schema
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          userId: 'user-123',
          email: 'buyer@gmail.com',
          name: 'AdaNew LovelaceNew',
          firstName: 'AdaNew',
          lastName: 'LovelaceNew',
          mobileNumber: '+14155552671',
          phone: '+14155552671', // Response alias only
          picture: undefined,
          isEmailVerified: true,
          isGuest: false,
        },
      });
    });

    it('allows clearing the mobileNumber by sending empty string', async () => {
      const mockUser = {
        _id: 'user-123',
        email: 'buyer@gmail.com',
        firstName: 'Ada',
        lastName: 'Lovelace',
        mobileNumber: '+918888888888',
        isActive: true,
        save: vi.fn(),
      };

      vi.mocked(UserModel.findById).mockResolvedValue(mockUser as any);

      const req = mockRequest({
        body: {
          firstName: 'Ada',
          lastName: 'Lovelace',
          mobileNumber: '', // Clear number
        },
      });
      const res = mockResponse();

      await AuthController.updateProfile(req, res);

      expect(mockUser.mobileNumber).toBeUndefined();
      expect(mockUser.save).toHaveBeenCalled();
    });

    it('throws unauthorized error if user is deactivated or missing', async () => {
      vi.mocked(UserModel.findById).mockResolvedValue(null);

      const req = mockRequest({
        body: {
          firstName: 'Ada',
          lastName: 'Lovelace',
        },
      });
      const res = mockResponse();

      await expect(AuthController.updateProfile(req, res)).rejects.toThrow(
        expect.objectContaining({
          statusCode: 401,
          message: 'User is deactivated or does not exist',
        })
      );
    });
  });

  describe('verifyMagicLinkOrOTP and loginWithGoogle - onboardingRequired Cases', () => {
    it('returns onboardingRequired: true when firstName is empty (Case 1)', async () => {
      const mockResult = {
        user: {
          _id: 'user-123',
          email: 'buyer@gmail.com',
          firstName: '',
          lastName: 'Doe',
        },
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
      };

      vi.mocked(AuthService.verifyMagicLinkOrOTP).mockResolvedValue(mockResult as any);

      const req = mockRequest({ body: { otp: '123456', email: 'buyer@gmail.com' } });
      const res = mockResponse();

      await AuthController.verifyMagicLinkOrOTP(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            onboardingRequired: true,
          }),
        })
      );
    });

    it('returns onboardingRequired: true when firstName is whitespace-only (Case 2)', async () => {
      const mockResult = {
        user: {
          _id: 'user-123',
          email: 'buyer@gmail.com',
          firstName: '   ',
          lastName: 'Doe',
        },
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
      };

      vi.mocked(AuthService.verifyMagicLinkOrOTP).mockResolvedValue(mockResult as any);

      const req = mockRequest({ body: { otp: '123456', email: 'buyer@gmail.com' } });
      const res = mockResponse();

      await AuthController.verifyMagicLinkOrOTP(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            onboardingRequired: true,
          }),
        })
      );
    });

    it('returns onboardingRequired: true when firstName is null/undefined (Case 3)', async () => {
      const mockResult = {
        user: {
          _id: 'user-123',
          email: 'buyer@gmail.com',
          firstName: null,
          lastName: 'Doe',
        },
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
      };

      vi.mocked(AuthService.verifyMagicLinkOrOTP).mockResolvedValue(mockResult as any);

      const req = mockRequest({ body: { otp: '123456', email: 'buyer@gmail.com' } });
      const res = mockResponse();

      await AuthController.verifyMagicLinkOrOTP(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            onboardingRequired: true,
          }),
        })
      );
    });

    it('returns onboardingRequired: false when firstName and lastName are present (Case 4)', async () => {
      const mockResult = {
        user: {
          _id: 'user-123',
          email: 'buyer@gmail.com',
          firstName: 'John',
          lastName: 'Doe',
        },
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
      };

      vi.mocked(AuthService.verifyMagicLinkOrOTP).mockResolvedValue(mockResult as any);

      const req = mockRequest({ body: { otp: '123456', email: 'buyer@gmail.com' } });
      const res = mockResponse();

      await AuthController.verifyMagicLinkOrOTP(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            onboardingRequired: false,
          }),
        })
      );
    });

    it('returns onboardingRequired: false for Google users when profile is complete', async () => {
      const mockResult = {
        user: {
          _id: 'user-123',
          email: 'google-user@gmail.com',
          firstName: 'Google',
          lastName: 'User',
        },
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
      };

      vi.mocked(AuthService.verifyGoogleToken).mockResolvedValue(mockResult as any);

      const req = mockRequest({ body: { idToken: 'google-token-123' } });
      const res = mockResponse();

      await AuthController.loginWithGoogle(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            onboardingRequired: false,
          }),
        })
      );
    });

    it('returns enriched user details (firstName, lastName, mobileNumber) in response payloads', async () => {
      const mockResult = {
        user: {
          _id: 'user-123',
          email: 'test@example.com',
          name: 'Jane Smith',
          picture: 'https://lh3.googleusercontent.com/a/photo',
          firstName: 'Jane',
          lastName: 'Smith',
          mobileNumber: '+919876543210',
        },
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
      };

      vi.mocked(AuthService.verifyGoogleToken).mockResolvedValue(mockResult as any);
      vi.mocked(AuthService.verifyMagicLinkOrOTP).mockResolvedValue(mockResult as any);

      // Verify Google login controller returns all details
      const googleReq = mockRequest({ body: { idToken: 'google-token-123' } });
      const googleRes = mockResponse();
      await AuthController.loginWithGoogle(googleReq, googleRes);

      expect(googleRes.json).toHaveBeenCalledWith({
        success: true,
        data: {
          user: {
            id: 'user-123',
            userId: 'user-123',
            phone: '+919876543210',
            isGuest: false,
            email: 'test@example.com',
            name: 'Jane Smith',
            picture: 'https://lh3.googleusercontent.com/a/photo',
            firstName: 'Jane',
            lastName: 'Smith',
            mobileNumber: '+919876543210',
            isEmailVerified: false,
          },
          token: 'mock-access-token',
          onboardingRequired: false,
        },
      });

      // Verify OTP verification controller returns all details
      const otpReq = mockRequest({ body: { otp: '123456', email: 'test@example.com' } });
      const otpRes = mockResponse();
      await AuthController.verifyMagicLinkOrOTP(otpReq, otpRes);

      expect(otpRes.json).toHaveBeenCalledWith({
        success: true,
        data: {
          user: {
            id: 'user-123',
            userId: 'user-123',
            phone: '+919876543210',
            isGuest: false,
            email: 'test@example.com',
            name: 'Jane Smith',
            picture: 'https://lh3.googleusercontent.com/a/photo',
            firstName: 'Jane',
            lastName: 'Smith',
            mobileNumber: '+919876543210',
            isEmailVerified: false,
          },
          token: 'mock-access-token',
          onboardingRequired: false,
        },
      });
    });
  });

  describe('Profile Photo Management', () => {
    let mockUser: any;

    beforeEach(() => {
      vi.mocked(UserModel.updateOne).mockResolvedValue({ matchedCount: 1 } as any);
      mockUser = {
        _id: 'user-123',
        picture: 'https://res.cloudinary.com/demo/image/upload/v1570975253/mad-entertrainment/profile-photos/old-photo.webp',
        isActive: true,
        save: vi.fn(),
      };
    });

    it('uploadProfilePhoto successfully uploads a new photo and deletes the old one', async () => {
      const { UploadService } = await import('../../services/admin/upload.service');
      vi.mocked(UserModel.findById).mockResolvedValue(mockUser as any);
      vi.mocked(UploadService.uploadImageBuffer).mockResolvedValue({
        url: 'https://cloudinary.com/new-photo.jpg',
        publicId: 'mad-entertrainment/profile-photos/new-filename',
        hash: 'mock-hash',
      });
      vi.mocked(UploadService.deleteImage).mockResolvedValue(undefined);

      // Create a mock png file buffer (with correct magic bytes for PNG)
      const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

      const req = {
        user: { sub: 'user-123' },
        file: {
          originalname: 'avatar.png',
          buffer: pngBuffer,
          mimetype: 'image/png',
        },
      } as any;
      const res = mockResponse();

      await AuthController.uploadProfilePhoto(req, res);

      expect(UserModel.findById).toHaveBeenCalledWith('user-123');
      expect(UploadService.deleteImage).toHaveBeenCalledWith('mad-entertrainment/profile-photos/old-photo');
      expect(UploadService.uploadImageBuffer).toHaveBeenCalled();
      expect(UserModel.updateOne).toHaveBeenCalledWith(
        { _id: 'user-123', isActive: true, picture: mockUser.picture },
        { $set: { picture: 'https://cloudinary.com/new-photo.jpg' } }
      );
      expect(UserModel.updateOne).toHaveBeenCalledBefore(UploadService.deleteImage);
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('cleans up the new photo and retains the old asset when the update loses a race', async () => {
      const { UploadService } = await import('../../services/admin/upload.service');
      vi.mocked(UserModel.findById).mockResolvedValue(mockUser);
      vi.mocked(UserModel.updateOne).mockResolvedValueOnce({ matchedCount: 0 } as any);
      vi.mocked(UploadService.uploadImageBuffer).mockResolvedValue({
        url: 'https://cloudinary.com/new.webp', publicId: 'new-photo', hash: 'hash',
      });
      const req = {
        user: { sub: 'user-123' },
        file: {
          originalname: 'avatar.png',
          buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
          mimetype: 'image/png',
        },
      };
      const res = mockResponse();

      await expect(AuthController.uploadProfilePhoto(req as any, res)).rejects.toThrow('Profile photo changed');
      expect(UploadService.deleteImage).toHaveBeenCalledExactlyOnceWith('new-photo');
    });

    it('deleteProfilePhoto deletes the photo and sets user picture to undefined', async () => {
      const { UploadService } = await import('../../services/admin/upload.service');
      vi.mocked(UserModel.findById).mockResolvedValue(mockUser as any);
      vi.mocked(UploadService.deleteImage).mockResolvedValue(undefined);

      const req = mockRequest();
      const res = mockResponse();

      await AuthController.deleteProfilePhoto(req, res);

      expect(UploadService.deleteImage).toHaveBeenCalledWith('mad-entertrainment/profile-photos/old-photo');
      expect(UserModel.updateOne).toHaveBeenCalledWith(
        { _id: 'user-123', isActive: true, picture: mockUser.picture },
        { $unset: { picture: 1 } }
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('deleteAccount rejects when confirmation text does not match DELETE or user email', async () => {
      const mockUserToDelete = {
        _id: 'user-123',
        email: 'user@example.com',
        isActive: true,
        save: vi.fn(),
      };
      vi.mocked(UserModel.findById).mockResolvedValue(mockUserToDelete as any);
      const req = mockRequest({ body: { confirmation: 'wrong-input' } });
      const res = mockResponse();

      await expect(AuthController.deleteAccount(req, res)).rejects.toThrow(
        'Please type "DELETE" or your email address to confirm account deletion'
      );
    });

    it('deleteAccount succeeds when confirmation is "DELETE"', async () => {
      const { UploadService } = await import('../../services/admin/upload.service');
      const mockUserToDelete = {
        _id: 'user-123',
        email: 'user@example.com',
        picture: 'https://res.cloudinary.com/mad/image/upload/v123/profile-photos/old-photo.jpg',
        isActive: true,
        save: vi.fn(),
      };
      vi.mocked(UserModel.findById).mockResolvedValue(mockUserToDelete as any);
      vi.mocked(UploadService.deleteImage).mockResolvedValue(undefined);

      const req = mockRequest({ body: { confirmation: 'DELETE' } });
      const res = mockResponse();

      await AuthController.deleteAccount(req, res);

      expect(mockUserToDelete.isActive).toBe(false);
      expect(mockUserToDelete.isEmailVerified).toBe(false);
      expect(mockUserToDelete.name).toBe('Deleted User');
      expect(mockUserToDelete.firstName).toBe('Deleted');
      expect(mockUserToDelete.lastName).toBe('User');
      expect(mockUserToDelete.save).toHaveBeenCalled();
      expect(res.clearCookie).toHaveBeenCalledWith('refreshToken');
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true, message: 'Your account has been permanently deleted.' })
      );
    });
  });
});
