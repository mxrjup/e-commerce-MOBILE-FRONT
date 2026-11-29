import assert from 'node:assert/strict';
import test from 'node:test';

import { ApiError } from '../src/services/api-client.ts';
import { getOrderStatusLabel, getTrackingTimeline, invoiceLink, loadOrderDetail, loadOrderHistory, mapOrderDetailResponse, mapOrderHistoryResponse } from '../src/services/order-status.ts';

test('order status labels and tracking steps match the mobile flow', () => {
  // Une commande NEW n'est pas encore payee : elle ne doit pas se dire confirmee.
  assert.equal(getOrderStatusLabel('NEW'), 'En attente de paiement');
  assert.equal(getOrderStatusLabel('IN_PREPARATION'), 'En préparation');
  assert.equal(getOrderStatusLabel('SHIPPED'), 'Expédiée');
  assert.equal(getOrderStatusLabel('DELIVERED'), 'Livrée');
  assert.equal(getOrderStatusLabel('CANCELLED'), 'Annulée');

  const timeline = getTrackingTimeline('SHIPPED');
  assert.deepEqual(timeline.map(step => step.key), ['NEW', 'IN_PREPARATION', 'SHIPPED', 'DELIVERED']);
  assert.equal(timeline[2].state, 'current');
  assert.equal(timeline[3].state, 'upcoming');
});

const STRIPE = 'https://invoice.stripe.com/i/acct_test/live_abc123';
const history = (invoiceUrl) => ({ id: 3, orderNumber: 'CMD-2026-000003', status: 'IN_PREPARATION', deliveryMode: 'STANDARD',
  totalInclTax: 200.11, itemCount: 1, createdAt: '2026-11-29T00:35:00Z', invoiceUrl });

test('only a real https invoice link is kept', () => {
  assert.equal(invoiceLink(STRIPE), STRIPE);
  assert.equal(invoiceLink(`  ${STRIPE}  `), STRIPE);
  for (const missing of [undefined, null, '', '   ', 'http://invoice.stripe.com/i/x', 'javascript:alert(1)', 'invoice.stripe.com/i/x']) {
    assert.equal(invoiceLink(missing), null, String(missing));
  }
});

test('the history and the detail use the invoice of the API, and none when it has none', () => {
  assert.equal(mapOrderHistoryResponse([history(STRIPE)])[0].invoiceUrl, STRIPE);
  assert.equal(mapOrderHistoryResponse([history(null)])[0].invoiceUrl, null);
  assert.equal(mapOrderHistoryResponse([{ ...history(undefined), invoiceUrl: undefined }])[0].invoiceUrl, null);
  const detail = { id: 3, orderNumber: 'CMD-2026-000003', status: 'NEW', deliveryMode: 'STANDARD', totalExclTax: 166.76,
    totalInclTax: 200.11, createdAt: '2026-11-29T00:35:00Z', items: [] };
  assert.equal(mapOrderDetailResponse({ ...detail, invoiceUrl: STRIPE }).invoiceUrl, STRIPE);
  assert.equal(mapOrderDetailResponse({ ...detail, invoiceUrl: null }).invoiceUrl, null);
  // Plus aucun lien fabrique dans les conversions.
  const all = JSON.stringify([mapOrderHistoryResponse([history(null)]), mapOrderDetailResponse({ ...detail, invoiceUrl: null })]);
  assert.doesNotMatch(all, /example\.com/);
});

const serverDown = () => new ApiError('http_error', 'La requête a échoué (503).', 503);

test('a failed history load gives the error and no order, and a retry gives the real orders', async () => {
  let calls = 0;
  const api = { get: async (path) => {
    calls += 1;
    assert.equal(path, '/api/orders/history');
    if (calls === 1) throw serverDown();
    return [history(null)];
  } };
  const failed = await loadOrderHistory(api);
  assert.deepEqual(failed.orders, []);
  assert.equal(failed.error, 'Le service est temporairement indisponible.');
  const retried = await loadOrderHistory(api);
  assert.equal(retried.error, '');
  assert.deepEqual(retried.orders.map(order => order.orderNumber), ['CMD-2026-000003']);
});

test('a failed detail load gives the error, a missing order gives none, and a retry gives the real order', async () => {
  const detail = { id: 3, orderNumber: 'CMD-2026-000003', status: 'NEW', deliveryMode: 'STANDARD', totalInclTax: 200.11,
    createdAt: '2026-11-29T00:35:00Z', invoiceUrl: null, items: [] };
  let calls = 0;
  const api = { get: async (path) => {
    calls += 1;
    assert.equal(path, '/api/orders/3');
    if (calls === 1) throw serverDown();
    return detail;
  } };
  assert.deepEqual(await loadOrderDetail(api, '3'), { order: null, error: 'Le service est temporairement indisponible.' });
  assert.equal((await loadOrderDetail(api, '3')).order.orderNumber, 'CMD-2026-000003');
  const missing = { get: async () => { throw new ApiError('http_error', 'La requête a échoué (404).', 404); } };
  assert.deepEqual(await loadOrderDetail(missing, '9'), { order: null, error: '' });
});
