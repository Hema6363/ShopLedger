# ShopLedger hosted demo

This release adapts the ShopLedger POS, invoice, inventory and Khata logic to a Cloudflare Worker. It uses synthetic products and customers. The original local Express application and database are maintained separately.

## Build and verify

Run `npm run build` to bundle the application and browser assets into `dist/server/index.js`. Run `node test/smoke.mjs` to exercise the Worker with an in-memory D1 substitute.

## Hosting

The Sites hosting manifest binds a D1 database as `DB`. The migration in `drizzle/` creates the demo state table. The first API request initializes the synthetic data. Updates use a version check to prevent concurrent writes from overwriting one another.

This is a private demonstration release. It has no connection to the original `data/db.json`.
