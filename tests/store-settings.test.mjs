import assert from 'node:assert/strict';
import test from 'node:test';

import { calculateShippingCost, fetchShippingSettings, missingForMinimum } from '../src/services/store-settings.ts';

const settings = { standardShippingFee: 4.99, expressShippingFee: 9.99, freeShippingThreshold: 50, minimumOrderAmount: 10 };

test('shipping fees follow the store settings of the back-office', () => {
  assert.equal(calculateShippingCost('STANDARD', 49.99, settings), 4.99);
  assert.equal(calculateShippingCost('STANDARD', 50, settings), 0);
  assert.equal(calculateShippingCost('EXPRESS', 200, settings), 9.99);
  assert.equal(calculateShippingCost('RELAY_POINT', 20, settings), 3.5);
  assert.equal(calculateShippingCost('CLICK_AND_COLLECT', 20, settings), 0);
});

test('the minimum order amount tells how much is missing', () => {
  assert.equal(missingForMinimum(6.5, settings), 3.5);
  assert.equal(missingForMinimum(10, settings), 0);
  assert.equal(missingForMinimum(12, settings), 0);
});

test('settings are read from the public route, numbers or numeric strings', async () => {
  const paths = [];
  const api = { get: async (path) => { paths.push(path); return { ...settings, standardShippingFee: '4.99', storeName: 'log' }; } };
  assert.deepEqual(await fetchShippingSettings(api), settings);
  assert.deepEqual(paths, ['/api/v1/store-settings']);
});

test('incomplete settings are refused rather than guessed', async () => {
  const api = { get: async () => ({ ...settings, expressShippingFee: null }) };
  await assert.rejects(fetchShippingSettings(api), /indisponibles/);
});
