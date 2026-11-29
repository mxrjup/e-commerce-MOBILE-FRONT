import assert from 'node:assert/strict';
import test from 'node:test';

import { ApiError } from '../src/services/api-client.ts';
import { ADDRESS_UNAVAILABLE, getOrderStatusLabel, getTrackingLabel, getTrackingTimeline, invoiceLink, loadOrderDetail, loadOrderHistory, mapOrderDetailResponse, mapOrderHistoryResponse } from '../src/services/order-status.ts';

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

const ORDER = { id: 7, orderNumber: 'CMD-2026-000007', status: 'SHIPPED', deliveryMode: 'STANDARD', totalExclTax: 100,
  totalInclTax: 120, createdAt: '2026-11-29T12:00:00Z', invoiceUrl: null, items: [], shippingAddressId: 12, carrier: 'Colissimo', trackingNumber: '6A123' };
const ADDRESSES = [
  { id: 11, label: 'Bureau', recipient: 'Ada L', street: '1 rue A', complement: '', zipCode: '69001', city: 'Lyon', country: 'France', isDefault: true },
  { id: 12, label: 'Maison', recipient: 'Ada L', street: '5 rue des Lilas', complement: 'Bât. B', zipCode: '75011', city: 'Paris', country: 'France', isDefault: false },
];
const shop = (order, addresses) => ({ get: async (path) => {
  if (path === '/api/v1/addresses') { if (addresses instanceof Error) throw addresses; return addresses; }
  assert.equal(path, `/api/orders/${order.id}`);
  return order;
} });

test('the order address is the one of the address book, found by its id', async () => {
  const { order, error } = await loadOrderDetail(shop(ORDER, ADDRESSES), '7');
  assert.equal(error, '');
  assert.equal(order.shippingAddress, 'Ada L, 5 rue des Lilas, Bât. B, 75011 Paris, France');
  assert.doesNotMatch(JSON.stringify(order), /mise à jour/);
});

test('a deleted or missing address shows as unavailable', async () => {
  assert.equal((await loadOrderDetail(shop({ ...ORDER, shippingAddressId: 99 }, ADDRESSES), '7')).order.shippingAddress, ADDRESS_UNAVAILABLE);
  assert.equal((await loadOrderDetail(shop({ ...ORDER, shippingAddressId: null }, ADDRESSES), '7')).order.shippingAddress, ADDRESS_UNAVAILABLE);
  assert.equal(ADDRESS_UNAVAILABLE, 'Adresse non disponible');
});

test('a failed address book does not fail the order', async () => {
  const { order, error } = await loadOrderDetail(shop(ORDER, serverDown()), '7');
  assert.equal(error, '');
  assert.equal(order.orderNumber, 'CMD-2026-000007');
  assert.equal(order.shippingAddress, ADDRESS_UNAVAILABLE);
});

test('the tracking shows the carrier and number only when the order has a number', () => {
  const detail = (fields) => mapOrderDetailResponse({ ...ORDER, ...fields });
  assert.equal(getTrackingLabel(detail({})), 'Colissimo · 6A123');
  assert.equal(getTrackingLabel(detail({ carrier: null })), '6A123');
  assert.equal(getTrackingLabel(detail({ status: 'IN_PREPARATION', carrier: null, trackingNumber: null })), 'Pas encore expédiée');
  assert.equal(getTrackingLabel(detail({ status: 'NEW', carrier: undefined, trackingNumber: '  ' })), 'Pas encore expédiée');
  for (const status of ['DELIVERED', 'CANCELLED']) {
    assert.equal(getTrackingLabel(detail({ status, carrier: null, trackingNumber: null })), null, status);
  }
  assert.doesNotMatch(JSON.stringify(detail({ trackingNumber: null })), /Suivi CMD/);
});

test('the timeline has the real order date on its first step and no invented date', () => {
  const timeline = getTrackingTimeline('DELIVERED', '2026-11-29T12:00:00Z');
  assert.deepEqual(timeline.map(step => step.date), ['29 novembre 2026', null, null, null]);
  assert.deepEqual(timeline.map(step => step.state), ['complete', 'complete', 'complete', 'current']);
  assert.deepEqual(getTrackingTimeline('NEW').map(step => step.date), [null, null, null, null]);
  assert.doesNotMatch(JSON.stringify(getTrackingTimeline('SHIPPED', ORDER.createdAt)), /Aujourd|Demain|En cours de livraison|Livraison terminée/);
});

const FROZEN = { recipient: 'Ada L', street: '9 quai Bas', complement: null, zipCode: '33000', city: 'Bordeaux', country: 'France' };
const counted = (order, addresses) => {
  const calls = [];
  const api = shop(order, addresses);
  return { calls, api: { get: (path) => { calls.push(path); return api.get(path); } } };
};

test('the address frozen in the order is shown without calling the address book', async () => {
  const { calls, api } = counted({ ...ORDER, shippingAddress: FROZEN }, ADDRESSES);
  const { order } = await loadOrderDetail(api, '7');
  assert.equal(order.shippingAddress, 'Ada L, 9 quai Bas, 33000 Bordeaux, France');
  assert.deepEqual(calls, ['/api/orders/7']);
  const noRecipient = mapOrderDetailResponse({ ...ORDER, shippingAddress: { ...FROZEN, recipient: null, complement: 'Apt 4' } });
  assert.equal(noRecipient.shippingAddress, '9 quai Bas, Apt 4, 33000 Bordeaux, France');
});

test('an order without a frozen address still uses the address book, then « Adresse non disponible »', async () => {
  const found = counted({ ...ORDER, shippingAddress: null }, ADDRESSES);
  assert.equal((await loadOrderDetail(found.api, '7')).order.shippingAddress, 'Ada L, 5 rue des Lilas, Bât. B, 75011 Paris, France');
  assert.deepEqual(found.calls, ['/api/orders/7', '/api/v1/addresses']);
  const deleted = counted({ ...ORDER, shippingAddress: null, shippingAddressId: 99 }, ADDRESSES);
  assert.equal((await loadOrderDetail(deleted.api, '7')).order.shippingAddress, ADDRESS_UNAVAILABLE);
  const failed = counted({ ...ORDER, shippingAddress: null }, serverDown());
  assert.equal((await loadOrderDetail(failed.api, '7')).order.shippingAddress, ADDRESS_UNAVAILABLE);
});
