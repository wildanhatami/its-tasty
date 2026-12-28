const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true,
  });
  try {
    for (const width of [390, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: 860 } });
      const root = process.env.BASE || "http://localhost:3000";
      await p.goto(root + "/katalog");
      await p.waitForURL(root + "/");
      assert.equal(await p.locator("nav a[href='/katalog']").count(), 0);
      assert.equal(await p.locator("main a[href*='wa.me']").count(), 0);
      assert.equal(await p.locator("footer a[href*='wa.me']").count(), 1);
      assert(
        await p.evaluate(
          () =>
            document.body.scrollWidth <= innerWidth &&
            document.images[0].complete &&
            document.images[0].naturalWidth > 0,
        ),
      );
      for (const path of [
        "/login",
        "/admin",
        "/checkout",
        "/keranjang",
        "/api/orders",
        "/api/auth/session",
      ]) {
        const r = await p.goto(root + path);
        assert.equal(r.status(), 404, path);
      }
      const admin = process.env.ADMIN || "http://localhost:3001";
      await p.goto(admin);
      await p.getByText("Masuk dengan Google").waitFor({ timeout: 5000 });
      assert.equal(await p.getByText("Produk & paket").count(), 0);
      assert.equal(
        (
          await p.request.get(
            admin + "/foto/10000000-0000-4000-8000-000000000001",
          )
        ).status(),
        403,
      );
      console.log(width, "empty, redirects, old routes and admin OK");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
