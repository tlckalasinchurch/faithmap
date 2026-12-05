import { del, put } from '@vercel/blob';
import { AppError } from '../errors';

/**
 * Minimal storage contract for photos (DEC-26, Q-16). Validation and visibility are tested
 * against a fake implementation of this interface; only the live upload needs a real Blob store.
 */
export interface PhotoStorage {
  upload(pathname: string, body: Buffer, contentType: string): Promise<{ url: string; pathname: string }>;
  delete(url: string): Promise<void>;
}

/**
 * Vercel Blob storage. Reads BLOB_READ_WRITE_TOKEN from process.env at call time.
 * Never put a real token in the repo; see .env.example.
 */
export class VercelBlobPhotoStorage implements PhotoStorage {
  async upload(pathname: string, body: Buffer, contentType: string) {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) {
      throw new AppError(503, 'BLOB_NOT_CONFIGURED', 'ยังไม่ได้ตั้งค่า BLOB_READ_WRITE_TOKEN สำหรับเก็บรูปภาพ');
    }
    const blob = await put(pathname, body, { access: 'public', contentType, token });
    return { url: blob.url, pathname: blob.pathname };
  }

  async delete(url: string) {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) {
      throw new AppError(503, 'BLOB_NOT_CONFIGURED', 'ยังไม่ได้ตั้งค่า BLOB_READ_WRITE_TOKEN สำหรับเก็บรูปภาพ');
    }
    await del(url, { token });
  }
}

/** The storage used by the photo service. Callers pass a fake explicitly in tests. */
export const photoStorage: PhotoStorage = new VercelBlobPhotoStorage();
