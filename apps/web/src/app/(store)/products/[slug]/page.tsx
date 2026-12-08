import type { Metadata } from 'next';
import { ProductDetailClient } from '@/components/product/ProductDetailClient';
import { formatPrice } from '@/lib/format';
import { serverApiFetch } from '@/lib/server-api';
import type { ProductDetailResponse } from '@/lib/types';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  try {
    const { product } = await serverApiFetch<ProductDetailResponse>(
      `/products/${encodeURIComponent(slug)}`,
      { revalidate: 60 }
    );

    const title = `${product.name} (${formatPrice(product.effectivePrice)}) | I Build It`;
    const description = product.description.slice(0, 160);

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        ...(product.primaryImageUrl
          ? { images: [{ url: product.primaryImageUrl }] }
          : {}),
      },
    };
  } catch {
    return {
      title: 'PC Hardware Component | I Build It',
      description:
        'Shop compatibility-verified PC hardware components with Cash on Delivery on I Build It.',
    };
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductDetailClient slug={slug} />;
}
