# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js and Express POS, Khata ledger and GST invoicing app. Start at `server.js` for route registration and the printable invoice endpoint. Shared settings live in `config.js`.

- `routes/` contains the products, orders, customers and reports routers.
- `lib/` contains pricing, tax, coupon, inventory, ledger, invoice and storage logic.
- `public/` contains the browser page, JavaScript and CSS.
- `data/db.json` holds the file-backed database. Treat changes to its records and ID counters carefully.
- `docs/` contains architecture documentation.

## Build, Test, and Development Commands

Run commands from the directory containing `package.json`.

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` starts the Express server. The default port is 3000.
- `npm test` currently exits with an error because no test suite is configured.

There is no separate build step.

## Coding Style & Module Organization

Match the existing JavaScript style using two-space indentation, semicolons, single-quoted strings and CommonJS `require` and `exports`. Use camelCase for functions and variables and lowercase filenames such as `lib/pricing.js`. Keep request handling in routers and reusable calculations in `lib/`. No formatter or linter is configured.

## Testing Guidelines

No automated test framework or coverage threshold is configured. When adding tests, place them in a `test/` directory with descriptive names such as `pricing.test.js` and update the npm test script. Cover mixed GST slabs, coupon limits, rounding and invoice reconciliation. Use a temporary database fixture for storage tests.

## Commits and Pull Requests

Git history was unavailable in this checkout. Use short, descriptive commit subjects, such as `Align invoice totals with checkout`. In pull requests, summarize the behavior change, list verification steps and link related issues. Include screenshots for browser UI changes.

## Local setup

Run `npm install` and `npm start` from the repository root, then open http://localhost:3000. The included database contains synthetic demo records. Set `SHOPLEDGER_ADMIN_KEY` to a private value if using the export endpoint.

The `hosted-demo/` directory contains the Cloudflare Worker adaptation used for the live demonstration. See its README for build and smoke-test commands.
