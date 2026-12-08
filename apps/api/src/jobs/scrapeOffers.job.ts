import { scraperService } from '../modules/scraper/scraper.service.js';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
let scrapeInterval: ReturnType<typeof setInterval> | null = null;

export function startOfferScrapeScheduler() {
  if (scrapeInterval) return;

  scrapeInterval = setInterval(() => {
    void scraperService
      .syncOffers()
      .then((res) => {
        console.log(
          `[scraper] Scheduled Moroccan store sync finished: ${res.updated} updated, ${res.blocked} blocked, ${res.failed} failed (total ${res.total})`
        );
      })
      .catch((err) => {
        console.error('[scraper] Scheduled sync error:', err);
      });
  }, SIX_HOURS_MS);

  if (typeof scrapeInterval.unref === 'function') {
    scrapeInterval.unref();
  }
}
