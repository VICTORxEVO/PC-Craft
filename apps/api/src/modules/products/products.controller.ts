import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  BooleanQueryParamSchema,
  HardwareCategorySchema,
  PaginationQuerySchema,
  ProductFilterQuerySchema,
} from '@ibuildit/shared';
import { productsService } from './products.service.js';

const FacetsQuerySchema = z.object({
  category: HardwareCategorySchema.optional(),
});

const AdminListExtraSchema = z.object({
  includeInactive: BooleanQueryParamSchema.optional(),
});

export const productsController = {
  async list(req: Request, res: Response) {
    const filters = ProductFilterQuerySchema.parse(req.query);
    const extra = AdminListExtraSchema.parse(req.query);
    const includeInactive =
      req.user?.role === 'ADMIN' && extra.includeInactive === true;

    const result = await productsService.listProducts(filters, {
      includeInactive,
    });
    res.status(200).json(result);
  },

  async facets(req: Request, res: Response) {
    const { category } = FacetsQuerySchema.parse(req.query);
    const result = await productsService.getFacets(category);
    res.status(200).json(result);
  },

  async getBySlug(req: Request, res: Response) {
    const slug = String(req.params.slug ?? '');
    const pagination = PaginationQuerySchema.parse(req.query);
    const result = await productsService.getBySlug(slug, {
      includeInactive: req.user?.role === 'ADMIN',
      reviewsPage: pagination.page,
      reviewsLimit: pagination.limit,
    });
    res.status(200).json(result);
  },

  async create(req: Request, res: Response) {
    const product = await productsService.createProduct(req.body);
    res.status(201).json({ product });
  },

  async update(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const product = await productsService.updateProduct(id, req.body);
    res.status(200).json({ product });
  },

  async remove(req: Request, res: Response) {
    const id = String(req.params.id ?? '');
    const result = await productsService.deleteProduct(id);
    res.status(200).json(result);
  },
};
