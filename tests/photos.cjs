const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
  });
  try {
    for (const width of [390, 1440]) {
      const results = [];
      for (let i = 0; i < 5; i++) {
        const context = await browser.newContext({
          viewport: { width, height: 860 },
          deviceScaleFactor: width === 390 ? 2 : 1,
        });
        const page = await context.newPage();
        if (process.env.PREVIEW_ACCESS) {
          const share = new URL(process.env.PREVIEW_ACCESS);
          assert.equal(share.origin, process.env.BASE);
          await context.request.get(share.href).catch(() => {
            throw Error("Akses Preview gagal");
          });
        }
        await page.addInitScript(() => {
          window.latestLCP = 0;
          new PerformanceObserver((batch) => {
            window.latestLCP = batch.getEntries().at(-1).startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
        });
        for (let visit = 0; visit < 2; visit++) {
          await page.goto(
            (process.env.BASE || "http://localhost:3000") + "/katalog",
            { waitUntil: "commit" },
          );
          const first = page.locator("article img").first();
          await first.waitFor({ state: "visible", timeout: 7000 });
          const ms = await first.evaluate(async (e) => {
            await e.decode();
            await new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            );
            if (
              e.getBoundingClientRect().top >= innerHeight ||
              getComputedStyle(e).opacity === "0"
            )
              throw Error("Foto belum terlihat");
            return Math.round(performance.now());
          });
          await page.waitForLoadState("load");
          const images = page.locator("article img");
          for (const img of await images.all()) {
            await img.scrollIntoViewIfNeeded();
            await img.evaluate((el) => el.decode());
          }
          assert(
            await page.evaluate(() => document.body.scrollWidth <= innerWidth),
          );
          const lcp = await page.evaluate(() => Math.round(window.latestLCP));
          results.push({ visit, ms, lcp, count: await images.count() });
        }
        await context.close();
      }
      for (const visit of [0, 1]) {
        const times = results.filter((r) => r.visit === visit);
        const median = (k) => times.map((r) => r[k]).sort((a, b) => a - b)[2];
        console.log({
          width,
          visit,
          images: times[0].count,
          ms: times.map((r) => r.ms),
          median: median("ms"),
          LCP: median("lcp"),
        });
        if (median("ms") > 2000) process.exitCode = 1;
      }
    }
  } finally {
    await browser.close();
  }
})();
