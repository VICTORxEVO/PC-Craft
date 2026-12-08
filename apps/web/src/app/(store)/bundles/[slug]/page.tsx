import type { Metadata } from 'next';
import { BundleDetailClient } from '@/components/bundles/BundleDetailClient';
import { formatPrice } from '@/lib/format';
import { serverApiFetch } from '@/lib/server-api';
import type { BundleDto } from '@/lib/types';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  try {
    const { bundle } = await serverApiFetch<{ bundle: BundleDto }>(
      `/bundles/${encodeURIComponent(slug)}`,
      { revalidate: 60 }
    );

    const title = `${bundle.name} (${formatPrice(bundle.bundlePrice)}) | I Build It`;
    const description = `${bundle.tagline} — Save ${formatPrice(bundle.savingsAmount)} (${bundle.savingsPercent}%) vs individual components.`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        ...(bundle.coverImageUrl
          ? { images: [{ url: bundle.coverImageUrl }] }
          : {}),
      },
    };
  } catch {
    return {
      title: 'Pre-Built PC Bundle | I Build It',
      description:
        'Curated, compatibility-verified PC rig bundles with built-in savings and Cash on Delivery.',
    };
  }
}

export default async function BundleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <BundleDetailClient slug={slug} />;
}
