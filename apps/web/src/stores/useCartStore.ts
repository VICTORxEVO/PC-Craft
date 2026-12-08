'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BundleDto, ProductDto } from '@/lib/types';

export interface CartProductItem {
  productId: string;
  slug: string;
  name: string;
  category: ProductDto['category'];
  brand: string;
  unitPrice: number;
  imageUrl: string | null;
  quantity: number;
  sourceLabel?: string;
}

export interface CartBundleItem {
  bundleId: string;
  slug: string;
  name: string;
  targetTier: string;
  bundlePrice: number;
  partsTotal: number;
  savingsAmount: number;
  coverImageUrl: string;
  quantity: number;
}

interface CartState {
  items: CartProductItem[];
  bundles: CartBundleItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addProduct: (product: ProductDto, quantity?: number, sourceLabel?: string) => void;
  addBuildParts: (
    parts: Array<{ product: ProductDto; quantity?: number }>,
    buildName?: string
  ) => void;
  addBundle: (bundle: BundleDto, quantity?: number) => void;
  updateProductQuantity: (
    productId: string,
    quantity: number,
    sourceLabel?: string
  ) => void;
  updateBundleQuantity: (bundleId: string, quantity: number) => void;
  removeProduct: (productId: string, sourceLabel?: string) => void;
  removeBundle: (bundleId: string) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      bundles: [],
      isDrawerOpen: false,

      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),

      addProduct: (product, quantity = 1, sourceLabel) =>
        set((state) => {
          const idx = state.items.findIndex(
            (i) =>
              i.productId === product.id &&
              (i.sourceLabel ?? '') === (sourceLabel ?? '')
          );

          if (idx >= 0) {
            const next = [...state.items];
            next[idx] = {
              ...next[idx]!,
              unitPrice: product.effectivePrice,
              quantity: Math.min(20, next[idx]!.quantity + quantity),
            };
            return { items: next };
          }

          return {
            items: [
              ...state.items,
              {
                productId: product.id,
                slug: product.slug,
                name: product.name,
                category: product.category,
                brand: product.brand,
                unitPrice: product.effectivePrice,
                imageUrl: product.primaryImageUrl,
                quantity: Math.min(20, Math.max(1, quantity)),
                sourceLabel,
              },
            ],
          };
        }),

      addBuildParts: (parts, buildName) =>
        set((state) => {
          const label = buildName ? `Custom Build: ${buildName}` : 'Custom PC Build';
          const next = [...state.items];

          for (const entry of parts) {
            const qty = entry.quantity ?? 1;
            const idx = next.findIndex(
              (i) =>
                i.productId === entry.product.id &&
                (i.sourceLabel ?? '') === label
            );
            if (idx >= 0) {
              next[idx] = {
                ...next[idx]!,
                unitPrice: entry.product.effectivePrice,
                quantity: Math.min(20, next[idx]!.quantity + qty),
              };
            } else {
              next.push({
                productId: entry.product.id,
                slug: entry.product.slug,
                name: entry.product.name,
                category: entry.product.category,
                brand: entry.product.brand,
                unitPrice: entry.product.effectivePrice,
                imageUrl: entry.product.primaryImageUrl,
                quantity: qty,
                sourceLabel: label,
              });
            }
          }

          return { items: next, isDrawerOpen: true };
        }),

      addBundle: (bundle, quantity = 1) =>
        set((state) => {
          const idx = state.bundles.findIndex((b) => b.bundleId === bundle.id);
          if (idx >= 0) {
            const next = [...state.bundles];
            next[idx] = {
              ...next[idx]!,
              bundlePrice: bundle.bundlePrice,
              partsTotal: bundle.partsTotal,
              savingsAmount: bundle.savingsAmount,
              quantity: Math.min(10, next[idx]!.quantity + quantity),
            };
            return { bundles: next };
          }

          return {
            bundles: [
              ...state.bundles,
              {
                bundleId: bundle.id,
                slug: bundle.slug,
                name: bundle.name,
                targetTier: bundle.targetTier,
                bundlePrice: bundle.bundlePrice,
                partsTotal: bundle.partsTotal,
                savingsAmount: bundle.savingsAmount,
                coverImageUrl: bundle.coverImageUrl,
                quantity: Math.min(10, Math.max(1, quantity)),
              },
            ],
          };
        }),

      updateProductQuantity: (productId, quantity, sourceLabel) =>
        set((state) => {
          if (quantity <= 0) {
            return {
              items: state.items.filter(
                (i) =>
                  !(
                    i.productId === productId &&
                    (i.sourceLabel ?? '') === (sourceLabel ?? '')
                  )
              ),
            };
          }
          return {
            items: state.items.map((i) =>
              i.productId === productId &&
              (i.sourceLabel ?? '') === (sourceLabel ?? '')
                ? { ...i, quantity: Math.min(20, quantity) }
                : i
            ),
          };
        }),

      updateBundleQuantity: (bundleId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return {
              bundles: state.bundles.filter((b) => b.bundleId !== bundleId),
            };
          }
          return {
            bundles: state.bundles.map((b) =>
              b.bundleId === bundleId
                ? { ...b, quantity: Math.min(10, quantity) }
                : b
            ),
          };
        }),

      removeProduct: (productId, sourceLabel) =>
        set((state) => ({
          items: state.items.filter(
            (i) =>
              !(
                i.productId === productId &&
                (i.sourceLabel ?? '') === (sourceLabel ?? '')
              )
          ),
        })),

      removeBundle: (bundleId) =>
        set((state) => ({
          bundles: state.bundles.filter((b) => b.bundleId !== bundleId),
        })),

      clearCart: () => set({ items: [], bundles: [] }),
    }),
    {
      name: 'ibuildit-cart-v1',
      partialize: (state) => ({
        items: state.items,
        bundles: state.bundles,
      }),
    }
  )
);

export function selectCartItemCount(state: CartState): number {
  const prodQty = state.items.reduce((sum, i) => sum + i.quantity, 0);
  const bundleQty = state.bundles.reduce((sum, b) => sum + b.quantity, 0);
  return prodQty + bundleQty;
}

export function selectCartEstimatedSubtotal(state: CartState): number {
  const prodSum = state.items.reduce(
    (sum, i) => sum + i.unitPrice * i.quantity,
    0
  );
  const bundleSum = state.bundles.reduce(
    (sum, b) => sum + b.bundlePrice * b.quantity,
    0
  );
  return Math.round((prodSum + bundleSum) * 100) / 100;
}
