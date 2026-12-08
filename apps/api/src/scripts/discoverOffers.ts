import 'dotenv/config';
import { prisma } from '../config/prisma.js';
import { discoveryService } from '../modules/scraper/discovery.service.js';

async function main() {
  const targetSlug = process.argv[2];

  if (targetSlug) {
    const product = await prisma.product.findUniqueOrThrow({
      where: { slug: targetSlug },
    });
    const res = await discoveryService.discoverForProduct(product.id, {
      replaceGuessedOffers: true,
    });
    console.log('DISCOVERY RESULT:', JSON.stringify(res, null, 2));

    const offers = await prisma.merchantOffer.findMany({
      where: { productId: product.id },
      include: { merchant: { select: { name: true } } },
      orderBy: [{ stockStatus: 'asc' }, { priceMad: 'asc' }],
    });
    for (const o of offers) {
      console.log(
        `${o.merchant.name} | ${o.priceMad ?? 'N/A'} DH | ${o.stockStatus} | ${o.productUrl}`
      );
    }
  } else {
    const res = await discoveryService.discover({ replaceGuessedOffers: true });
    console.log('DISCOVERY RESULT:', JSON.stringify(res, null, 2));
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
