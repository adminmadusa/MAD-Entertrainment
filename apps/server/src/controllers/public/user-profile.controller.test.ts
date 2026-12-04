import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserModel } from '../../models/user.schema';
import { UserProfileController } from './user-profile.controller';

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

vi.mock('../../config/env', () => ({ getEnv: () => ({ NODE_ENV: 'test' }) }));

vi.mock('../../utils/logger', () => ({
  logger: {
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
  res.clearCookie = vi.fn().mockReturnValue(res);
  return res;
};

describe('User profile media and deletion', () => {
  let mockUser: any;

  beforeEach(() => {
    vi.clearAllMocks();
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

    await UserProfileController.uploadProfilePhoto(req, res);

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

    await expect(UserProfileController.uploadProfilePhoto(req as any, res)).rejects.toThrow('Profile photo changed');
    expect(UploadService.deleteImage).toHaveBeenCalledExactlyOnceWith('new-photo');
  });

  it('deleteProfilePhoto deletes the photo and sets user picture to undefined', async () => {
    const { UploadService } = await import('../../services/admin/upload.service');
    vi.mocked(UserModel.findById).mockResolvedValue(mockUser as any);
    vi.mocked(UploadService.deleteImage).mockResolvedValue(undefined);

    const req = mockRequest();
    const res = mockResponse();

    await UserProfileController.deleteProfilePhoto(req, res);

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

    await expect(UserProfileController.deleteAccount(req, res)).rejects.toThrow(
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

    await UserProfileController.deleteAccount(req, res);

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
