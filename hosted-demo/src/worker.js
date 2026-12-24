const config = load('config');
const inventory = load('lib/inventory');
const pricing = load('lib/pricing');
const coupons = load('lib/coupons');
const tax = load('lib/tax');
const ledger = load('lib/ledger');
const orders = load('lib/orders');
const invoice = load('lib/invoice');
const reports = load('lib/reports');

function seed() {
  return {
    nextOrderId: 1001, nextSettlementId: 501, settlements: [], auditLog: [], orders: [],
    products: [
      { id: 1, sku: 'DEMO-001', name: 'Basmati Rice 5kg', category: 'Staples', unit: 'bag', hsn: '1006', price: 640, stock: 40, reserved: 0 },
      { id: 2, sku: 'DEMO-002', name: 'Cow Ghee 500ml', category: 'Dairy', unit: 'jar', hsn: '0405', price: 420, stock: 30, reserved: 0 },
      { id: 3, sku: 'DEMO-003', name: 'Assam Tea 1kg', category: 'Beverages', unit: 'pack', hsn: '0902', price: 380, stock: 50, reserved: 0 },
      { id: 4, sku: 'DEMO-004', name: 'Toor Dal 1kg', category: 'Staples', unit: 'pack', hsn: '0713', price: 165, stock: 35, reserved: 0 },
      { id: 5, sku: 'DEMO-005', name: 'Chilli Powder 500g', category: 'Spices', unit: 'pack', hsn: '0904', price: 210, stock: 24, reserved: 0 }
    ],
    customers: [
      { id: 1, name: 'Meera Demo', phone: '', type: 'Retail', gstin: '', creditLimit: 5000, openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 },
      { id: 2, name: 'Demo Wholesale', phone: '', type: 'Wholesale', gstin: '', creditLimit: 15000, openingBalance: 0, totalBilled: 0, totalSettled: 0, balance: 0 }
    ]
  };
}

async function readState(db) {
  let row = await db.prepare('SELECT version, data FROM shop_state WHERE id = 1').first();
  if (!row) {
    await db.prepare('INSERT OR IGNORE INTO shop_state (id, version, data) VALUES (1, 0, ?)')
      .bind(JSON.stringify(seed())).run();
    row = await db.prepare('SELECT version, data FROM shop_state WHERE id = 1').first();
  }
  return { version: row.version, state: JSON.parse(row.data) };
}

async function save(db, snapshot) {
  const result = await db.prepare('UPDATE shop_state SET data = ?, version = version + 1 WHERE id = 1 AND version = ?')
    .bind(JSON.stringify(snapshot.state), snapshot.version).run();
  return result.meta.changes === 1;
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
}
function error(message, status = 400) { return json({ error: message }, status); }
function audit(state, action, details) {
  state.auditLog.unshift({ ts: new Date().toISOString(), action, details });
  state.auditLog = state.auditLog.slice(0, 100);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === 'GET' && Object.prototype.hasOwnProperty.call(assets, path)) {
      const type = path.endsWith('.css') ? 'text/css' : path.endsWith('.js') ? 'text/javascript' : 'text/html';
      return new Response(assets[path], { headers: { 'Content-Type': type + '; charset=utf-8' } });
    }
    if (!path.startsWith('/api/') && !/^\/orders\/[^/]+\/invoice$/.test(path)) return error('Not found', 404);
    try {
      const snapshot = await readState(env.DB);
      const state = snapshot.state;
      const query = Object.fromEntries(url.searchParams);
      const method = request.method;
      const body = method === 'POST' ? await request.json() : {};
      if (method === 'GET') {
        if (path === '/api/products') {
          let products = state.products.map(p => ({ ...p, gstPercent: tax.getSlabPercent(p), sellable: inventory.getSellableStock(p), reorderLevel: p.reorderLevel || 10 }));
          if (query.category && query.category !== 'all') products = products.filter(p => p.category.toLowerCase() === query.category.toLowerCase());
          if (query.search) products = products.filter(p => [p.name, p.sku, p.hsn].join(' ').toLowerCase().includes(query.search.toLowerCase()));
          return json(products);
        }
        if (path === '/api/coupons') return json(coupons.listActive());
        if (path === '/api/orders') return json(orders.list(state, query));
        if (path === '/api/customers') return json({ customers: ledger.listCustomers(state), settlements: state.settlements.slice(0, 25) });
        if (path === '/api/reports/dashboard') return json({ shop: config.shop, summary: reports.getDashboardSummary(state), recentAudit: state.auditLog.slice(0, 12) });
        if (path === '/api/reports/gst-reconciliation') return json(reports.getGstReconciliation(state));
        const orderMatch = path.match(/^\/api\/orders\/([^/]+)$/);
        if (orderMatch) {
          const order = orders.get(state, orderMatch[1]);
          return order ? json(order) : error('Order not found', 404);
        }
        const invoiceMatch = path.match(/^\/orders\/([^/]+)\/invoice$/);
        if (invoiceMatch) {
          const order = orders.get(state, invoiceMatch[1]);
          return order ? new Response(invoice.render(order), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }) : error('Order not found', 404);
        }
      }
      if (method === 'POST' && path === '/api/pricing/preview') {
        const items = (body.items || []).map(it => {
          const product = inventory.find(state.products, it.id);
          return product && Number(it.qty) > 0 ? { ...product, qty: Number(it.qty) } : null;
        }).filter(Boolean);
        const code = coupons.normalizeCode(body.coupon);
        const couponStatus = coupons.validate(code, pricing.subtotal(items));
        return json({ totals: pricing.computeTotals(items, couponStatus.valid ? code : ''), couponStatus });
      }
      let result;
      let status = 200;
      if (method === 'POST' && path === '/api/orders') {
        if (!Array.isArray(body.items) || !body.items.length) return error('Pick at least one item');
        const items = [];
        for (const item of body.items) {
          const product = inventory.find(state.products, item.id);
          const qty = Number(item.qty);
          if (!product || !Number.isSafeInteger(qty) || qty < 1) return error('Invalid product or quantity');
          items.push({ id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty });
        }
        const stock = inventory.check(state.products, items);
        if (!stock.ok) return error(stock.msg, 409);
        const code = coupons.normalizeCode(body.coupon);
        const check = coupons.validate(code, pricing.subtotal(items));
        if (!check.valid) return error(check.error);
        const totals = pricing.computeTotals(items, code);
        const paymentMode = String(body.paymentMode || 'cash').toLowerCase();
        const customerId = body.customerId ? Number(body.customerId) : null;
        const customer = ledger.findCustomer(state, customerId);
        if (paymentMode === 'khata') {
          if (!customer) return error('Select a registered Khata customer');
          const charge = ledger.chargeOrderToKhata(state, customerId, totals.total);
          if (!charge.ok) return error(charge.error, 409);
        }
        inventory.reserve(state.products, items);
        result = orders.add(state, {
          customer: customer ? customer.name : String(body.customer || 'Walk-in'),
          customerId, paymentMode, status: 'completed', items, coupon: code,
          subtotal: totals.subtotal, discount: totals.discount, tax: totals.tax, total: totals.total
        });
        audit(state, 'ORDER_CREATED', 'Order #' + result.id);
        status = 201;
      } else if (method === 'POST' && /^\/api\/customers\/[^/]+\/settle$/.test(path)) {
        const id = path.split('/')[3];
        result = ledger.recordSettlement(state, id, body.amount, body.mode || 'upi', body.note || '');
        if (!result.ok) return error(result.error);
        audit(state, 'KHATA_SETTLEMENT', 'Customer #' + id);
        status = 201;
      } else if (method === 'POST' && /^\/api\/orders\/[^/]+\/cancel$/.test(path)) {
        result = orders.cancel(state, path.split('/')[3], body.reason);
        if (!result.ok) return error(result.error);
        audit(state, 'ORDER_CANCELLED', 'Order #' + result.order.id);
        result = result.order;
      } else {
        return error('Not found', 404);
      }
      if (!await save(env.DB, snapshot)) return error('Another change was saved. Please retry.', 409);
      return json(result, status);
    } catch (err) {
      return error('Unable to process request', 500);
    }
  }
};
