'use client';

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers/AppProviders';
import { ApiError, apiFetch } from '@/lib/api-client';
import type { ProductDto, WishlistItemDto } from '@/lib/types';

export function useWishlist() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const wishlistKey = ['wishlist', user?.id ?? 'guest'] as const;

  const query = useQuery<{ items: WishlistItemDto[] }>({
    queryKey: wishlistKey,
    queryFn: () => apiFetch<{ items: WishlistItemDto[] }>('/wishlist'),
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const wishlistedIds = useMemo(() => {
    const set = new Set<string>();
    if (!user) return set;
    for (const item of query.data?.items ?? []) {
      set.add(item.productId);
    }
    return set;
  }, [query.data, user]);

  const toggleMutation = useMutation({
    mutationFn: async ({
      product,
      currentlyWishlisted,
    }: {
      product: ProductDto;
      currentlyWishlisted: boolean;
    }) => {
      if (currentlyWishlisted) {
        await apiFetch(`/wishlist/${encodeURIComponent(product.id)}`, {
          method: 'DELETE',
        });
      } else {
        await apiFetch(`/wishlist/${encodeURIComponent(product.id)}`, {
          method: 'POST',
        });
      }
      return { product, nextState: !currentlyWishlisted };
    },
    onMutate: async ({ product, currentlyWishlisted }) => {
      await queryClient.cancelQueries({ queryKey: wishlistKey });
      const previous =
        queryClient.getQueryData<{ items: WishlistItemDto[] }>(wishlistKey);

      queryClient.setQueryData<{ items: WishlistItemDto[] }>(
        wishlistKey,
        (old) => {
          const currentItems = old?.items ?? [];
          if (currentlyWishlisted) {
            return {
              items: currentItems.filter((i) => i.productId !== product.id),
            };
          }
          if (currentItems.some((i) => i.productId === product.id)) {
            return { items: currentItems };
          }
          return {
            items: [
              {
                id: `optimistic-${product.id}`,
                productId: product.id,
                createdAt: new Date().toISOString(),
                product,
              },
              ...currentItems,
            ],
          };
        }
      );

      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(wishlistKey, context.previous);
      }
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to update wishlist'
      );
    },
    onSuccess: ({ product, nextState }) => {
      toast.success(
        nextState
          ? `Saved ${product.name} to wishlist`
          : `Removed ${product.name} from wishlist`
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: wishlistKey });
    },
  });

  const toggleWishlist = (product: ProductDto) => {
    if (!user) {
      toast.info('Sign in to save hardware parts to your wishlist');
      return;
    }
    const currentlyWishlisted = wishlistedIds.has(product.id);
    toggleMutation.mutate({ product, currentlyWishlisted });
  };

  return {
    items: user ? (query.data?.items ?? []) : [],
    isLoading: Boolean(user) && query.isLoading,
    wishlistedIds,
    isWishlisted: (productId: string) =>
      Boolean(user) && wishlistedIds.has(productId),
    toggleWishlist,
    isToggling: toggleMutation.isPending,
  };
}
