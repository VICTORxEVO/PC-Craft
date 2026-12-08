import 'dotenv/config';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { startOfferScrapeScheduler } from './jobs/scrapeOffers.job.js';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`[api] I Build It server listening on http://localhost:${env.PORT}`);
  startOfferScrapeScheduler();
});
