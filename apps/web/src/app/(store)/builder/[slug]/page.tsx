import type { Metadata } from 'next';
import { SharedBuildClient } from '@/components/builder/SharedBuildClient';
import { formatPrice, formatWattage } from '@/lib/format';
import { serverApiFetch } from '@/lib/server-api';
import type { CustomBuildDto } from '@/lib/types';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  try {
    const { build } = await serverApiFetch<{ build: CustomBuildDto }>(
      `/builds/${encodeURIComponent(slug)}`,
      { revalidate: 60 }
    );

    const previewImg =
      build.showcaseImages[0]?.url ??
      build.items.find((i) => i.slotCategory === 'CASE')?.product
        .primaryImageUrl ??
      build.items[0]?.product.primaryImageUrl ??
      undefined;

    const title = `${build.name} — Custom PC Build | I Build It`;
    const description = `Custom ${build.items.length}-part PC build (${formatWattage(build.estimatedWattage)}, ${formatPrice(build.liveTotalPrice)}) configured on I Build It.`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        ...(previewImg ? { images: [{ url: previewImg }] } : {}),
      },
    };
  } catch {
    return {
      title: 'Shared Custom PC Build | I Build It',
      description:
        'Inspect, customize, or order this shared custom PC build on I Build It.',
    };
  }
}

export default async function SharedBuildPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <SharedBuildClient slug={slug} />;
}
