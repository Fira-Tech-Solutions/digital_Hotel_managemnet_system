import { apiRequest } from './api';

export interface UploadResult {
  url: string;
  publicId?: string;
  provider: 'cloudinary' | 'local';
  width?: number;
  height?: number;
  format?: string;
}

export interface UploadStorageStatus {
  provider: 'cloudinary' | 'local';
  configured: boolean;
  folder: string;
}

export async function getUploadStorageStatus(): Promise<UploadStorageStatus> {
  return apiRequest<UploadStorageStatus>('/api/admin/uploads/status');
}

export async function uploadImageFile(
  file: File,
  folder: 'menu' | 'hotel' | 'rooms' | 'general' = 'general'
): Promise<UploadResult> {
  const formData = new FormData();
  formData.append('folder', folder);
  formData.append('file', file);

  return apiRequest<UploadResult>('/api/admin/uploads', {
    method: 'POST',
    body: formData,
    isFormData: true,
  });
}
