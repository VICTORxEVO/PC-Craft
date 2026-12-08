import { Router } from 'express';
import { requireAdmin } from '../../middlewares/auth.middleware.js';
import { uploadSingleImage } from '../../middlewares/upload.middleware.js';
import { uploadsController } from './uploads.controller.js';

export const uploadsRouter = Router();

// Milestone V1: Uploads are strictly restricted to Administrators
uploadsRouter.get('/config', requireAdmin, uploadsController.getConfig);
uploadsRouter.post(
  '/image',
  requireAdmin,
  uploadSingleImage('file'),
  uploadsController.uploadImage
);
