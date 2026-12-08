import type { Request, Response } from 'express';
import { z } from 'zod';
import { BooleanQueryParamSchema, ScrapeStatusSchema } from '@ibuildit/shared';
import { merchantsService } from './merchants.service.js';

const ListMerchantsQuerySchema = z.object({
  includeInactive: BooleanQueryParamSchema.optional(),
});

const ListOffersQuerySchema = z.object({
  productId: z.string().trim().min(1).optional(),
  merchantId: z.string().trim().min(1).optional(),
  scrapeStatus: ScrapeStatusSchema.optional(),
});

export const merchantsController = {
  async list(req: Request, res: Response) {
    const query = ListMerchantsQuerySchema.parse(req.query);
    const includeInactive =
      req.user?.role === 'ADMIN' && query.includeInactive === true;
    const items = await merchantsService.listMerchants({ includeInactive });
    res.status(200).json({ items });
  },

  async create(req: Request, res: Response) {
    const merchant = await merchantsService.createMerchant(req.body);
    res.status(201).json({ merchant });
  },

  async update(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const merchant = await merchantsService.updateMerchant(id, req.body);
    res.status(200).json({ merchant });
  },

  async remove(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const result = await merchantsService.deleteMerchant(id);
    res.status(200).json(result);
  },

  async listOffers(req: Request, res: Response) {
    const query = ListOffersQuerySchema.parse(req.query);
    const items = await merchantsService.listOffers(query);
    res.status(200).json({ items });
  },

  async upsertOffer(req: Request, res: Response) {
    const offer = await merchantsService.upsertOffer(req.body);
    res.status(201).json({ offer });
  },

  async updateOffer(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const offer = await merchantsService.updateOffer(id, req.body);
    res.status(200).json({ offer });
  },

  async removeOffer(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const result = await merchantsService.deleteOffer(id);
    res.status(200).json(result);
  },
};
