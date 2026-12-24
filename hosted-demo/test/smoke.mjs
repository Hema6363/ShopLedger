import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

let row;
const db = {
  prepare(sql) {
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      async first() { return row && { ...row }; },
      async run() {
        if (sql.startsWith('INSERT')) {
          if (!row) row = { version: 0, data: args[0] };
          return { meta: { changes: 1 } };
        }
        if (sql.startsWith('UPDATE') && row.version === args[1]) {
          row = { version: row.version + 1, data: args[0] };
          return { meta: { changes: 1 } };
        }
        return { meta: { changes: 0 } };
      }
    };
  }
};
async function call(path, body) {
  return worker.fetch(new Request('https://demo.example' + path, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  }), { DB: db });
}
assert.equal((await call('/')).status, 200);
assert.equal((await (await call('/api/products')).json()).length, 5);
const orderResponse = await call('/api/orders', {
  items: [{ id: 1, qty: 1 }, { id: 2, qty: 1 }], paymentMode: 'khata', customerId: 1
});
assert.equal(orderResponse.status, 201);
const order = await orderResponse.json();
assert.equal(order.tax, 82.4);
assert.ok((await (await call('/orders/' + order.id + '/invoice')).text()).includes('Invoice Total'));
const settlement = await call('/api/customers/1/settle', { amount: '500' });
assert.equal(settlement.status, 201);
assert.equal((await settlement.json()).customer.totalSettled, 1700);
assert.equal((await call('/api/customers/1/settle', { amount: 'abc' })).status, 400);
console.log('Worker smoke tests passed');
