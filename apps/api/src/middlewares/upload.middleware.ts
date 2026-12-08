import multer from 'multer';
import { AppError } from './error.middleware.js';

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export const ALLOWED_IMAGE_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
} as const;

export type AllowedImageMimeType = keyof typeof ALLOWED_IMAGE_MIME_TYPES;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype in ALLOWED_IMAGE_MIME_TYPES) {
      cb(null, true);
      return;
    }
    cb(
      new AppError(
        400,
        'Unsupported image type. Allowed formats: JPG, PNG, WEBP, AVIF',
        'INVALID_FILE_TYPE'
      )
    );
  },
});

export function uploadSingleImage(fieldName = 'file') {
  return upload.single(fieldName);
}
