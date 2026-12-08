import type { Request, Response } from 'express';
import { z } from 'zod';
import { GuestOrderLookupQuerySchema } from '@ibuildit/shared';
import { ordersService } from './orders.service.js';

const CancelBodySchema = z.object({
  token: z.string().trim().min(8).optional(),
});

export const ordersController = {
  async quote(req: Request, res: Response) {
    const quote = await ordersService.quoteOrder(req.body);
    res.status(200).json({ quote });
  },

  async createCod(req: Request, res: Response) {
    const order = await ordersService.createCodOrder(req.body, {
      userId: req.user?.sub,
      ipAddress: req.ip,
    });
    res.status(201).json({ order });
  },

  async listMine(req: Request, res: Response) {
    const items = await ordersService.listMyOrders(req.user!.sub);
    res.status(200).json({ items });
  },

  async getByOrderNumber(req: Request, res: Response) {
    const orderNumber = String(req.params.orderNumber ?? '');
    const query = GuestOrderLookupQuerySchema.parse(req.query);
    const order = await ordersService.getOrderByNumber(orderNumber, {
      userId: req.user?.sub,
      isAdmin: req.user?.role === 'ADMIN',
      token: query.token,
      phone: query.phone,
    });
    res.status(200).json({ order });
  },

  async cancel(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const query = GuestOrderLookupQuerySchema.parse(req.query);
    const body = CancelBodySchema.parse(req.body ?? {});
    const order = await ordersService.cancelOrder(id, {
      userId: req.user?.sub,
      token: body.token ?? query.token,
    });
    res.status(200).json({ order });
  },
};
