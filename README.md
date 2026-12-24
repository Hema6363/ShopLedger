# ShopLedger

Node.js and Express POS, GST invoicing, inventory and Khata credit ledger.

## Run locally

Install Node.js, then run:

```sh
npm install
npm start
```

Open http://localhost:3000. The included database contains synthetic demo records. Set `SHOPLEDGER_ADMIN_KEY` to a private value if using the export endpoint.

## Tests

Run `node --test` for the in-memory tests.

## Hosted demo

The `hosted-demo/` directory contains the Cloudflare Worker adaptation. See its README for build and smoke-test commands. The hosted demo uses a D1 binding named `DB`.
