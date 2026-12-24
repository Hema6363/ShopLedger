const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function ids(ordersList) {
  return ordersList.map(order => order.id);
}

function ledgerDb() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: default order uses chronological sorting', () => {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: ISO date filters use chronological bounds', () => {
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-01-30' })), [1, 2]);
  assert.deepEqual(ids(orders.list(orderDb(), { to: '2022-01-30' })), [2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), {
    from: '2022-01-01', to: '2022-03-15'
  })), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns ISO strings', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('30/01/2022'), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.getFiscalYear('30/01/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement updates totalSettled numerically', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -1, '0', '-1']) {
    const db = ledgerDb();
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});

test('CURRENT BEHAVIOUR: non-numeric string settlement is rejected', () => {
  const db = ledgerDb();
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, before);
});

test('Orders use chronological sorting and inclusive date picker bounds', () => {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), {
    from: '2022-01-30', to: '2022-03-15'
  })), [1, 2]);
  assert.deepEqual(ids(orders.list(orderDb(), { to: '2021-12-31' })), [3]);
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('String settlement updates Meera balance numerically and invalid amounts are rejected', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  for (const amount of [0, -1, 'abc', '', null, Infinity, NaN]) {
    const fresh = ledgerDb();
    const before = structuredClone(fresh);
    assert.equal(ledger.recordSettlement(fresh, 1, amount).ok, false);
    assert.deepEqual(fresh, before);
  }
});
