import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StorageProvider, UploadFolder } from '@ibuildit/shared';
import { env } from '../../config/env.js';
import {
  getSupabaseAdminClient,
  isSupabaseStorageConfigured,
} from '../../config/supabase.js';
import { AppError } from '../../middlewares/error.middleware.js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  type AllowedImageMimeType,
} from '../../middlewares/upload.middleware.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_ROOT_DIR = path.resolve(__dirname, '../../../uploads');

export interface UploadImageParams {
  buffer: Buffer;
  mimeType: string;
  folder: UploadFolder;
  subFolder?: string;
  provider?: 'LOCAL' | 'SUPABASE';
}

const ALLOWED_STORAGE_PREFIXES = ['products/', 'bundles/', 'builds/'] as const;

function sanitizeSubFolder(subFolder?: string): string | null {
  if (!subFolder) return null;
  const cleaned = subFolder.replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.length > 0 ? cleaned : null;
}

function isSafeStorageKey(
  storageKey: string,
  allowedPrefix?: string
): boolean {
  if (!storageKey || storageKey.startsWith('/') || storageKey.startsWith('\\')) {
    return false;
  }
  if (storageKey.includes('..') || storageKey.includes('\\')) {
    return false;
  }
  if (allowedPrefix) {
    return storageKey.startsWith(allowedPrefix);
  }
  return ALLOWED_STORAGE_PREFIXES.some((prefix) =>
    storageKey.startsWith(prefix)
  );
}

export interface UploadedMediaResult {
  url: string;
  storageProvider: 'LOCAL' | 'SUPABASE';
  storageKey: string;
}

export const mediaStorageService = {
  getConfig() {
    const localEnabled = !(
      env.NODE_ENV === 'production' && !env.ALLOW_LOCAL_UPLOADS_IN_PROD
    );
    const supabaseEnabled = isSupabaseStorageConfigured();

    return {
      defaultProvider: env.DEFAULT_UPLOAD_PROVIDER,
      maxFileSizeMb: MAX_UPLOAD_SIZE_BYTES / (1024 * 1024),
      providers: {
        LOCAL: localEnabled,
        SUPABASE: supabaseEnabled,
        EXTERNAL_URL: true,
      },
    };
  },

  async uploadImage(params: UploadImageParams): Promise<UploadedMediaResult> {
    if (!(params.mimeType in ALLOWED_IMAGE_MIME_TYPES)) {
      throw new AppError(
        400,
        'Unsupported image MIME type',
        'INVALID_FILE_TYPE'
      );
    }

    const ext =
      ALLOWED_IMAGE_MIME_TYPES[params.mimeType as AllowedImageMimeType];
    const targetProvider = params.provider ?? env.DEFAULT_UPLOAD_PROVIDER;
    const filename = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const safeSubFolder = sanitizeSubFolder(params.subFolder);
    const storageKey = safeSubFolder
      ? `${params.folder}/${safeSubFolder}/${filename}`
      : `${params.folder}/${filename}`;

    if (targetProvider === 'LOCAL') {
      if (env.NODE_ENV === 'production' && !env.ALLOW_LOCAL_UPLOADS_IN_PROD) {
        throw new AppError(
          400,
          'LOCAL disk uploads are disabled in production. Use SUPABASE storage.',
          'LOCAL_UPLOADS_DISABLED'
        );
      }

      const folderPath = safeSubFolder
        ? path.join(UPLOADS_ROOT_DIR, params.folder, safeSubFolder)
        : path.join(UPLOADS_ROOT_DIR, params.folder);
      await fs.mkdir(folderPath, { recursive: true });
      const fullPath = path.join(folderPath, filename);
      await fs.writeFile(fullPath, params.buffer);

      return {
        url: `/uploads/${storageKey}`,
        storageProvider: 'LOCAL',
        storageKey,
      };
    }

    if (targetProvider === 'SUPABASE') {
      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        throw new AppError(
          503,
          'Supabase Storage credentials are not configured on the server',
          'SUPABASE_NOT_CONFIGURED'
        );
      }

      const { error } = await supabase.storage
        .from(env.SUPABASE_STORAGE_BUCKET)
        .upload(storageKey, params.buffer, {
          contentType: params.mimeType,
          upsert: false,
        });

      if (error) {
        throw new AppError(
          502,
          `Supabase Storage upload failed: ${error.message}`,
          'SUPABASE_UPLOAD_FAILED'
        );
      }

      const { data: publicUrlData } = supabase.storage
        .from(env.SUPABASE_STORAGE_BUCKET)
        .getPublicUrl(storageKey);

      return {
        url: publicUrlData.publicUrl,
        storageProvider: 'SUPABASE',
        storageKey,
      };
    }

    throw new AppError(400, 'Invalid upload provider', 'INVALID_PROVIDER');
  },

  async deleteMedia(item: {
    storageProvider: StorageProvider;
    storageKey?: string | null;
    allowedPrefix?: string;
  }): Promise<void> {
    if (!item.storageKey) return;
    if (!isSafeStorageKey(item.storageKey, item.allowedPrefix)) {
      return;
    }

    if (item.storageProvider === 'LOCAL') {
      const resolvedTarget = path.resolve(UPLOADS_ROOT_DIR, item.storageKey);
      const safePrefix = UPLOADS_ROOT_DIR + path.sep;
      if (!resolvedTarget.startsWith(safePrefix)) {
        return; // Prevent directory traversal
      }
      try {
        await fs.unlink(resolvedTarget);
      } catch {
        // Ignore if file was already removed
      }
      return;
    }

    if (item.storageProvider === 'SUPABASE') {
      const supabase = getSupabaseAdminClient();
      if (!supabase) return;
      await supabase.storage
        .from(env.SUPABASE_STORAGE_BUCKET)
        .remove([item.storageKey]);
    }
  },
};
