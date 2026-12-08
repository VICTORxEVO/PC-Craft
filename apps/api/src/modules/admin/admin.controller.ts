import type { Request, Response } from 'express';
import { z } from 'zod';
import { OrderStatusSchema, PaginationQuerySchema } from '@ibuildit/shared';
import { expireOverduePendingOrders } from '../../jobs/expirePendingOrders.job.js';
import { discoveryService } from '../scraper/discovery.service.js';
import { scraperService } from '../scraper/scraper.service.js';
import { adminService } from './admin.service.js';

const AdminOrdersQuerySchema = PaginationQuerySchema.extend({
  status: OrderStatusSchema.optional(),
  q: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
});

export const adminController = {
  async stats(_req: Request, res: Response) {
    const data = await adminService.getStats();
    res.status(200).json(data);
  },

  async listOrders(req: Request, res: Response) {
    const filters = AdminOrdersQuerySchema.parse(req.query);
    const result = await adminService.listOrders(filters);
    res.status(200).json(result);
  },

  async updateOrderStatus(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const order = await adminService.updateOrderStatus(id, req.body);
    res.status(200).json({ order });
  },

  async expireOverdue(_req: Request, res: Response) {
    const result = await expireOverduePendingOrders();
    res.status(200).json(result);
  },

  async syncScraper(req: Request, res: Response) {
    const result = await scraperService.syncOffers(req.body ?? {});
    res.status(200).json(result);
  },

  async discoverOffers(req: Request, res: Response) {
    const result = await discoveryService.discover(req.body ?? {});
    res.status(200).json(result);
  },
};
