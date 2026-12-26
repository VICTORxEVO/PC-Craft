import { scraperService } from '../modules/scraper/scraper.service.js';

const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const RECHECK_AFTER_MS = 6 * 60 * 60 * 1000;
let scrapeInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Every 15 minutes, checks all offers not checked in the last 6 hours. What is
 * due comes from the database, so a restart does not reset the 6-hour wait.
 */
async function syncDueOffers() {
  if (scraperService.isFullSyncRunning()) return;

  try {
    const res = await scraperService.syncOffers(
      {},
      {
        limit: null,
        checkedBefore: new Date(Date.now() - RECHECK_AFTER_MS),
      }
    );
    if (res.total === 0) return;
    console.log(
      `[scraper] Scheduled Moroccan store sync finished: ${res.updated} updated, ${res.blocked} blocked, ${res.failed} failed (total ${res.total})`
    );
  } catch (err) {
    console.error('[scraper] Scheduled sync error:', err);
  }
}

export function startOfferScrapeScheduler() {
  if (scrapeInterval) return;

  scrapeInterval = setInterval(() => void syncDueOffers(), CHECK_INTERVAL_MS);

  if (typeof scrapeInterval.unref === 'function') {
    scrapeInterval.unref();
  }
}

export function stopOfferScrapeScheduler() {
  if (scrapeInterval) clearInterval(scrapeInterval);
  scrapeInterval = null;
}
