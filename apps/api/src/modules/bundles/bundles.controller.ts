import type { Request, Response } from 'express';
import { z } from 'zod';
import { BooleanQueryParamSchema } from '@ibuildit/shared';
import { bundlesService } from './bundles.service.js';

const ListBundlesQuerySchema = z.object({
  targetTier: z.string().trim().min(1).max(60).optional(),
  featured: BooleanQueryParamSchema.optional(),
  includeInactive: BooleanQueryParamSchema.optional(),
});

export const bundlesController = {
  async list(req: Request, res: Response) {
    const query = ListBundlesQuerySchema.parse(req.query);
    const includeInactive =
      req.user?.role === 'ADMIN' && query.includeInactive === true;

    const items = await bundlesService.listBundles({
      targetTier: query.targetTier,
      featured: query.featured,
      includeInactive,
    });

    res.status(200).json({ items });
  },

  async getBySlug(req: Request, res: Response) {
    const slug = String(req.params.slug ?? '');
    const bundle = await bundlesService.getBundleBySlug(slug, {
      includeInactive: req.user?.role === 'ADMIN',
    });

    res.status(200).json({ bundle });
  },

  async create(req: Request, res: Response) {
    const bundle = await bundlesService.createBundle(req.body);
    res.status(201).json({ bundle });
  },

  async update(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const bundle = await bundlesService.updateBundle(id, req.body);
    res.status(200).json({ bundle });
  },

  async remove(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const result = await bundlesService.deleteBundle(id);
    res.status(200).json(result);
  },
};
