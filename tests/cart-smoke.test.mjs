import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApiClient } from '../src/services/api-client.ts';

// A variant on sale in the live catalogue, to drive the cart against a real server.
async function firstAvailableVariant(api) {
  const page = await api.get('/api/catalog/products?size=20', { auth: false });
  for (const product of page.content.filter(item => item.available)) {
    const detail = await api.get(`/api/catalog/products/${encodeURIComponent(product.slug)}`, { auth: false });
    const variant = detail.variants.find(item => item.available);
    if (variant) return variant;
  }
  return undefined;
}

test('live catalogue variant can be added, read through another client, updated and removed', {
  skip: !process.env.CART_SMOKE_URL,
}, async () => {
  let token = null;
  const storage = { read: async () => token, write: async value => { token = value; } };
  const api = createApiClient(process.env.CART_SMOKE_URL, async () => null, storage);
  const other = createApiClient(process.env.CART_SMOKE_URL, async () => null, storage);
  const variant = await firstAvailableVariant(api);
  assert.ok(variant);
  try {
    const added = await api.post('/api/cart/items', { variantId: variant.id, quantity: 1 }, { auth: false });
    assert.ok(token);
    assert.equal(added.items[0].available, true);
    const cart = await other.get('/api/cart', { auth: false });
    assert.equal(cart.items[0].variantId, variant.id);
    const itemId = cart.items[0].id;
    const updated = await other.patch(`/api/cart/items/${itemId}`, { quantity: 2 }, { auth: false });
    assert.equal(updated.items[0].quantity, 2);
    await other.delete(`/api/cart/items/${itemId}`, { auth: false });
    assert.equal((await api.get('/api/cart', { auth: false })).items.length, 0);
  } finally {
    if (token) await api.delete('/api/cart', { auth: false });
  }
});
