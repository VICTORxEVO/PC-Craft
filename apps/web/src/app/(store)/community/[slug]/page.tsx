import type { Metadata } from 'next';
import { CommunityBuildDetailClient } from '@/components/community/CommunityBuildDetailClient';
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

    const coverImage =
      build.showcaseImages[0]?.url ??
      build.items.find((i) => i.slotCategory === 'CASE')?.product
        .primaryImageUrl ??
      build.items.find((i) => i.slotCategory === 'GPU')?.product
        .primaryImageUrl ??
      undefined;

    const description =
      build.description ??
      `${build.name} by ${build.user?.name ?? 'Community Builder'} — ${build.items.length} parts, ${formatWattage(build.estimatedWattage)}, ${formatPrice(build.liveTotalPrice)} on I Build It.`;

    return {
      title: `${build.name} — Community Build | I Build It`,
      description,
      openGraph: {
        title: `${build.name} | I Build It Community`,
        description,
        type: 'article',
        ...(coverImage ? { images: [{ url: coverImage }] } : {}),
      },
    };
  } catch {
    return {
      title: 'Community PC Build | I Build It',
      description:
        'Explore custom PC builds, verified compatibility, and live wattage on I Build It.',
    };
  }
}

export default async function CommunityBuildDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CommunityBuildDetailClient slug={slug} />;
}
