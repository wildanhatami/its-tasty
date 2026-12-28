const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.BASE || "http://localhost:3000";
const admin = process.env.ADMIN || "http://localhost:3001";
async function configure(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: width === 390 ? 2 : 1,
  });
  if (process.env.PREVIEW_ACCESS) {
    const access = new URL(process.env.PREVIEW_ACCESS);
    assert.equal(access.origin, base);
    await context.request.get(access.href).catch(() => {
      throw Error("Akses Preview gagal");
    });
  }
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  await page.addInitScript(() => {
    window.lastLCP = 0;
    new PerformanceObserver((batch) => {
      window.lastLCP = batch.getEntries().at(-1).startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  return page;
}
async function photo(page) {
  await page.goto(base, { waitUntil: "commit" });
  const img = page.locator(".hero img");
  await img.waitFor({ state: "visible" });
  const time = await img.evaluate(async (el) => {
    await el.decode();
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    if (!el.naturalWidth || el.getBoundingClientRect().top >= innerHeight)
      throw Error("Foto utama belum terlihat");
    return Math.round(performance.now());
  });
  await page.waitForLoadState("load");
  return { time, lcp: await page.evaluate(() => Math.round(window.lastLCP)) };
}
async function layout(page, width) {
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const blocks = await page
    .locator(".hero")
    .evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(" ").length);
  assert.equal(blocks, width <= 650 ? 1 : 2);
  assert.equal(await page.locator('footer a[href*="wa.me"]').count(), 1);
  const instagram = await page
    .locator('footer a[href*="instagram.com"]')
    .getAttribute("href");
  const hasProducts =
    (await page.locator("nav a[href='/katalog']").count()) > 0;
  assert.equal(
    await page.locator(".hero .btn").getAttribute("href"),
    hasProducts ? "/katalog" : "/tentang-kami",
  );
  await page.goto(base + "/tentang-kami");
  assert.equal(await page.locator(".story a").getAttribute("href"), instagram);
  if (await page.locator(".story img").count())
    await page.locator(".story img").evaluate((e) => e.decode());
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  if (process.env.CAPTURE)
    await page.screenshot({
      path: process.env.CAPTURE + "-about-" + width + ".png",
    });
  console.log(
    "Tata letak",
    width,
    "lulus. Foto cerita",
    await page.locator(".story img").count(),
  );
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
  });
  try {
    for (const width of [390, 1440, 650, 651]) {
      const runs = process.env.PERF && [390, 1440].includes(width) ? 5 : 1;
      const times = [],
        warm = [],
        lcps = [];
      for (let i = 0; i < runs; i++) {
        const p = await configure(browser, width);
        const a = await photo(p);
        times.push(a.time);
        lcps.push(a.lcp);
        if (runs > 1) warm.push((await photo(p)).time);
        if (!i) {
          if (process.env.CAPTURE)
            await p.screenshot({
              path: process.env.CAPTURE + "-home-" + width + ".png",
            });
          await layout(p, width);
        }
        await p.context().close();
      }
      const median = (values) =>
        values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
      console.log({
        width,
        median: median(times),
        warm: median(warm),
        lcp: median(lcps),
        times,
      });
      if (runs === 5 && median(times) > 2000) process.exitCode = 1;
    }
    if (!process.env.PREVIEW_ACCESS) {
      const p = await browser.newPage();
      await p.goto(admin + "/website");
      await p.getByText("Masuk dengan Google").waitFor({ timeout: 8000 });
      assert.equal(await p.locator("form#site-fields").count(), 0);
      console.log("Akses anonim ditolak");
    }
  } finally {
    await browser.close();
  }
})();
