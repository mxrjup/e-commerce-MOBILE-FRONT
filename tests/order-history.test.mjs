import assert from 'node:assert/strict';
import test from 'node:test';

import { getOrderStatusLabel, getTrackingTimeline, getOrderHistoryData, invoiceLink, mapOrderDetailResponse, mapOrderHistoryResponse } from '../src/services/order-status.ts';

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

test('history data exposes a realistic recent order list', () => {
  const orders = getOrderHistoryData();
  assert.ok(Array.isArray(orders));
  assert.ok(orders.length >= 2);
  assert.equal(orders[0].status, 'SHIPPED');
  assert.equal(orders[0].items.length >= 1, true);
  // Des commandes d'exemple n'ont pas de vraie facture : pas de lien invente.
  assert.ok(orders.every(order => order.invoiceUrl === null));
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
  // Plus aucun lien fabrique, ni dans les donnees d'exemple ni dans les conversions.
  const all = JSON.stringify([getOrderHistoryData(), mapOrderHistoryResponse([history(null)]), mapOrderDetailResponse({ ...detail, invoiceUrl: null })]);
  assert.doesNotMatch(all, /example\.com/);
});
