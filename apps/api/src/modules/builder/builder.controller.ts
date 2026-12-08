import type { Request, Response } from 'express';
import { CommunityBuildQuerySchema } from '@ibuildit/shared';
import { AppError } from '../../middlewares/error.middleware.js';
import { builderService } from './builder.service.js';

export const builderController = {
  async validate(req: Request, res: Response) {
    const result = await builderService.validateBuild(req.body.items);
    res.status(200).json(result);
  },

  async create(req: Request, res: Response) {
    const build = await builderService.createBuild(req.body, req.user?.sub);
    res.status(201).json({ build });
  },

  async listCommunity(req: Request, res: Response) {
    const query = CommunityBuildQuerySchema.parse(req.query);
    const result = await builderService.listCommunityBuilds(
      query,
      req.user?.sub
    );
    res.status(200).json(result);
  },

  async listMine(req: Request, res: Response) {
    const builds = await builderService.listUserBuilds(req.user!.sub);
    res.status(200).json({ items: builds });
  },

  async getBySlug(req: Request, res: Response) {
    const slug = String(req.params.slug ?? '');
    const build = await builderService.getBuildBySlug(slug, req.user?.sub);
    res.status(200).json({ build });
  },

  async toggleLike(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const result = await builderService.toggleBuildLike(id, req.user!.sub);
    res.status(200).json(result);
  },

  async uploadShowcaseImage(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    if (!req.file) {
      throw new AppError(
        400,
        'Image file is required under form field "file"',
        'MISSING_FILE'
      );
    }

    const altText =
      typeof req.body?.altText === 'string' ? req.body.altText : undefined;

    const build = await builderService.uploadShowcaseImage(
      id,
      {
        userId: req.user!.sub,
        isAdmin: req.user!.role === 'ADMIN',
      },
      {
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        altText,
      }
    );

    res.status(201).json({ build });
  },

  async update(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const build = await builderService.updateBuild(id, req.user!.sub, req.body);
    res.status(200).json({ build });
  },

  async remove(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const result = await builderService.deleteBuild(id, {
      userId: req.user!.sub,
      isAdmin: req.user!.role === 'ADMIN',
    });
    res.status(200).json(result);
  },
};
