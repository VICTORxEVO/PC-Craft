import type { Request, Response } from 'express';
import { z } from 'zod';
import { UploadFolderSchema } from '@ibuildit/shared';
import { AppError } from '../../middlewares/error.middleware.js';
import { mediaStorageService } from './uploads.service.js';

const UploadBodySchema = z.object({
  folder: UploadFolderSchema.default('products'),
  provider: z.enum(['LOCAL', 'SUPABASE']).optional(),
});

export const uploadsController = {
  getConfig(_req: Request, res: Response) {
    res.status(200).json(mediaStorageService.getConfig());
  },

  async uploadImage(req: Request, res: Response) {
    if (!req.file) {
      throw new AppError(
        400,
        'Image file is required under form field "file"',
        'MISSING_FILE'
      );
    }

    const parsedBody = UploadBodySchema.parse(req.body ?? {});
    const uploaded = await mediaStorageService.uploadImage({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      folder: parsedBody.folder,
      provider: parsedBody.provider,
    });

    res.status(201).json(uploaded);
  },
};
