const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 mixed 5% and 12%, no coupon',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
      { id: 2, name: 'Ghee', price: 200, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    coupon: '',
    invoice: { subtotal: 840, discount: 0, tax: 56, cgst: 28, sgst: 28, total: 896, rates: [5, 12], lineTax: [32, 24] },
    checkout: { subtotal: 840, discount: 0, tax: 56, total: 896 }
  },
  {
    name: '#1002 SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 1000, qty: 1, hsn: '1006', gstRate: undefined },
      { id: 2, name: 'Ghee', price: 200, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 1200, discount: 120, tax: 66.6, cgst: 33.3, sgst: 33.3, total: 1146.6, rates: [5, 12], lineTax: [45, 21.6] },
    checkout: { subtotal: 1200, discount: 120, tax: 66.6, total: 1146.6 }
  },
  {
    name: '#1004 SAVE10 capped at checkout',
    items: [
      { id: 1, name: 'Rice', price: 2240, qty: 1, hsn: '1006', gstRate: undefined }
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5], lineTax: [104.5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: '#1008 all 18%, no coupon',
    items: [
      { id: 3, name: 'Tea', price: 1000, qty: 1, hsn: '0902', gstRate: undefined }
    ],
    coupon: '',
    invoice: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180, rates: [18], lineTax: [180] },
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  }
];

for (const example of cases) {
  test('CURRENT BEHAVIOUR: ' + example.name, () => {
    const actual = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    const checkout = pricing.computeTotals(example.items, example.coupon);
    const { rows, ...figures } = actual;
    const { rates, lineTax, ...expected } = example.invoice;
    assert.deepEqual(figures, expected);
    assert.deepEqual(rows.map(row => row.gstPercent), rates);
    assert.deepEqual(rows.map(row => row.lineTax), lineTax);
    for (const key of Object.keys(example.checkout)) {
      assert.equal(checkout[key], example.checkout[key], 'checkout ' + key);
    }
  });
}

test('Invoice matches checkout for mixed slabs and capped SAVE10', () => {
  const items = [
    { id: 1, name: 'Rice', price: 2000, qty: 1, hsn: '1006' },
    { id: 2, name: 'Ghee', price: 240, qty: 1, hsn: '0405' }
  ];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const actual = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });

  assert.equal(actual.subtotal, checkout.subtotal);
  assert.equal(actual.discount, 150);
  assert.equal(actual.tax, checkout.tax);
  assert.equal(actual.cgst, checkout.cgst);
  assert.equal(actual.sgst, checkout.sgst);
  assert.equal(actual.total, checkout.total);
  assert.deepEqual(actual.rows.map(row => row.gstPercent), [5, 12]);
  assert.deepEqual(actual.rows.map(row => row.lineTax), checkout.lines.map(line => line.tax));
});
