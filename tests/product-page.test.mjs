import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInThisContext } from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { mapOrderDetailResponse, mapOrderHistoryResponse } from '../src/services/order-status.ts';

const require = createRequire(import.meta.url);
const native = require('react-native-web');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Render the actual TSX with the installed React server renderer. Only platform
// boundaries, navigation and the request hook are substituted (no new runner).
function screen(state, params = { id: 'test-slug' }, target, deps = {}) {
  const actions = [];
  const navigation = [];
  const buttons = [];
  const cache = new Map();
  const opened = [];
  const updates = [];
  const mocks = {
    'react-native': { ...native, Linking: { openURL: async url => opened.push(url) }, Pressable: props => {
      buttons.push(props);
      return React.createElement(native.Pressable, props);
    } },
    'react-native-safe-area-context': { SafeAreaView: native.View },
    // A page that loads its data in an effect: its first state can be given (the server render runs no effect),
    // and the updates of its other states are recorded (a retry, for instance).
    ...(deps.initialState ? { react: { ...React, useState: init => init === undefined ? [deps.initialState, () => {}] : [React.useState(init)[0], update => updates.push(update)] } } : {}),
    'expo-image': { Image: native.Image },
    'expo-router': { useLocalSearchParams: () => params, router: {
      replace: path => navigation.push(['replace', path]), push: path => navigation.push(['push', path]),
      navigate: path => navigation.push(['navigate', path]),
    }, usePathname: () => '/' },
  };
  function load(path) {
    if (path.endsWith('/use-api') || path.endsWith('\\use-api')) return { useApi: () => deps.api ?? null };
    if (path.endsWith('/use-auth') || path.endsWith('\\use-auth')) return { useAuth: () => ({ ready: true, user: deps.user ?? null }) };
    // The side menu reads the session storage of each platform: not under test here.
    if (path.endsWith('/side-menu') || path.endsWith('\\side-menu')) return { SideMenu: () => null };
    if (path.endsWith('/use-product') || path.endsWith('\\use-product')) return { useProduct: slug => {
      actions.push(['load', slug]);
      return { ...state, retry: () => actions.push(['retry']) };
    } };
    const filename = ['', '.tsx', '.ts'].map(ext => path + ext).find(existsSync);
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = { exports: {} };
    cache.set(filename, module);
    const js = ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText;
    const localRequire = name => {
      if (name.endsWith('.css')) return {};
      if (mocks[name]) return mocks[name];
      if (name.startsWith('@/')) return load(resolve(root, 'src', name.slice(2)));
      if (name.startsWith('.')) return load(resolve(dirname(filename), name));
      return require(name);
    };
    runInThisContext(`(function(require,module,exports){${js}\n})`, { filename })(localRequire, module, module.exports);
    return module.exports;
  }
  const Route = target ? load(resolve(root, target.file))[target.name] : load(resolve(root, 'src/app/product/[id].tsx')).default;
  const html = renderToStaticMarkup(React.createElement(Route, target?.props));
  function press(label) {
    const button = buttons.find(p => renderToStaticMarkup(p.children).includes(label));
    assert.ok(button, `Missing control ${label}`);
    button.onPress();
  }
  function control(label) {
    return buttons.find(p => p.accessibilityLabel === label || renderToStaticMarkup(p.children).includes(label));
  }
  // By its exact label: a card that contains the button would also match by its markup.
  function labelled(label) {
    return buttons.find(p => p.accessibilityLabel === label);
  }
  return { html, actions, navigation, press, control, labelled, opened, updates };
}

test('route passes its slug to the loader and renders loading state', () => {
  const result = screen({ loading: true });
  assert.deepEqual(result.actions, [['load', 'test-slug']]);
  assert.match(result.html, /Chargement du produit/);
});

test('HTTP errors and missing products display their own state and a working retry action', () => {
  const error = screen({ error: 'Service indisponible' });
  assert.match(error.html, /Service indisponible/);
  error.press('Réessayer');
  assert.deepEqual(error.actions.at(-1), ['retry']);
  const missing = screen({ notFound: true, error: 'Erreur HTTP' });
  assert.match(missing.html, /Produit introuvable/);
  assert.doesNotMatch(missing.html, /Erreur HTTP/);
});

test('catalogue and existing cart controls use Expo Router destinations', () => {
  const result = screen({ loading: true });
  result.press('Retour au catalogue');
  result.press('Voir mon panier');
  assert.deepEqual(result.navigation, [['replace', '/catalog'], ['push', '/cart']]);
});

test('successful product renders backend content and starts loading public reviews', () => {
  const result = screen({ data: {
    id: 1, slug: 'test-slug', title: 'Produit de test', brand: { name: 'Marque' }, category: { name: 'Catégorie' }, description: '<p>Description sûre</p><script>alert(1)</script>',
    variants: [{ id: 9, sku: 'SKU-9', values: { Couleur: 'Noir' }, priceInclTax: 100, regularPriceInclTax: 120, ecoTaxInclTax: null, available: true, lowStock: true, images: [] }],
    attributes: [{ name: 'Couleur', values: ['Noir'] }], specifications: [{ key: 'Poids', value: '100 g' }],
  } });
  for (const text of ['Produit de test', 'Marque', 'Catégorie', 'Description sûre', '100,00', '120,00', 'Stock faible', 'SKU-9', 'Poids', '100 g', 'Aucune image disponible', 'Chargement des avis', 'Connectez-vous pour donner votre avis', 'Les accessoires associés ne sont pas encore disponibles']) assert.ok(result.html.includes(text), text);
  assert.doesNotMatch(result.html, /alert\(1\)|<script/);
});

test('catalogue card displays real prices and opens the product by slug, not numeric ID', () => {
  const product = { id: 72, slug: 'slug-produit', title: 'Article test', brand: { name: 'Marque' }, category: { name: 'Catégorie' }, priceInclTax: 25, regularPriceInclTax: 30, imageUrl: null, available: false, variantCount: 2 };
  const result = screen({}, {}, { file: 'src/components/shared/catalog/catalog-products.tsx', name: 'ProductLink', props: { product } });
  for (const text of ['Article test', '25,00', '30,00', 'À partir de', 'Indisponible', 'Image indisponible']) assert.ok(result.html.includes(text), text);
  result.press('Article test');
  assert.deepEqual(result.navigation, [['push', { pathname: '/product/[id]', params: { id: 'slug-produit' } }]]);
});

test('search results reuse the catalogue card and open the actual product slug', () => {
  const product = { id: 73, slug: 'produit-recherche', title: 'Produit recherché', brand: { name: 'Marque', slug: 'marque' }, category: { name: 'Catégorie', slug: 'categorie' }, priceInclTax: 25, regularPriceInclTax: 30, imageUrl: null, available: true, variantCount: 2 };
  const catalog = screen({}, {}, { file: 'src/components/shared/catalog/catalog-products.tsx', name: 'ProductLink', props: { product } });
  const search = screen({}, {}, { file: 'src/components/pages/search/search-product-card.tsx', name: 'SearchProductCard', props: { product } });
  assert.ok(search.html.includes(catalog.html), 'Search must render the same card as the catalogue');
  search.press('Voir le produit');
  assert.deepEqual(search.navigation, [['push', { pathname: '/product/[id]', params: { id: 'produit-recherche' } }]]);
  const single = screen({}, {}, { file: 'src/components/pages/search/search-product-card.tsx', name: 'SearchProductCard', props: { product: { ...product, variantCount: 1, regularPriceInclTax: null } } });
  assert.doesNotMatch(single.html, /À partir de|30,00/);
});

const sellable = (available, extra = {}) => ({ data: {
  id: 1, slug: 'test-slug', title: 'Clavier test', brand: { name: 'Marque' }, category: { name: 'Catégorie' }, description: null,
  variants: [{ id: 9, sku: 'SKU-9', values: {}, priceInclTax: 100, regularPriceInclTax: null, ecoTaxInclTax: null, available, lowStock: false, images: [] }],
  attributes: [], specifications: [], ...extra,
} });

test('product page adds the selected variant to the cart, as a guest or with the account', async () => {
  for (const user of [null, { id: 'abc' }]) {
    const calls = [];
    const api = { post: async (...args) => { calls.push(args); return {}; } };
    const result = screen(sellable(true), undefined, undefined, { api, user });
    const button = result.control('Ajouter Clavier test au panier');
    assert.ok(button, 'Missing add-to-cart button');
    assert.equal(button.disabled, false);
    assert.match(result.html, /Ajouter au panier/);
    assert.match(result.html, /Voir mon panier/, 'The cart link stays in the footer');
    button.onPress();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.deepEqual(calls, [['/api/cart/items', { variantId: 9, quantity: 1 }, { auth: Boolean(user) }]]);
  }
});

test('the add-to-cart button sits in the fixed footer, next to the cart link', () => {
  const result = screen(sellable(true), undefined, undefined, { api: { post: async () => ({}) } });
  // Dans la barre fixe du bas, toujours visible, et plus sous le choix des variantes.
  const footer = result.html.slice(result.html.indexOf('data-testid="product-footer"'));
  assert.ok(result.html.includes('data-testid="product-footer"'), 'Missing footer');
  assert.match(footer, /Ajouter au panier/);
  assert.match(footer, /Voir mon panier/);
  assert.ok(footer.indexOf('Ajouter au panier') < footer.indexOf('Voir mon panier'), 'The add button comes first');
  assert.equal(result.html.split('Ajouter au panier').length - 1, 1, 'A single add-to-cart button');
});

test('no add-to-cart button while the product is loading', () => {
  const result = screen({ loading: true });
  assert.doesNotMatch(result.html, /Ajouter au panier/);
  assert.match(result.html, /Voir mon panier/);
});

test('an unavailable variant cannot be added to the cart', () => {
  const calls = [];
  const result = screen(sellable(false), undefined, undefined, { api: { post: async (...args) => calls.push(args) } });
  const button = result.control('Ajouter Clavier test au panier');
  assert.ok(button, 'Missing add-to-cart button');
  assert.equal(button.disabled, true);
  assert.match(result.html, /Indisponible/);
  assert.doesNotMatch(result.html, />Ajouter au panier</);
  assert.deepEqual(calls, []);
});

test('orders page invites a guest to log in, like the other account pages', () => {
  const result = screen({}, {}, { file: 'src/components/pages/orders/order-history-page.tsx', name: 'OrderHistoryPage', props: {} });
  assert.match(result.html, /Connectez-vous pour consulter vos commandes/);
  result.press('Se connecter');
  assert.deepEqual(result.navigation.at(-1), ['navigate', '/login']);
});

test('the order history offers the invoice only when the order has one', () => {
  const user = { id: 'abc' };
  const api = { get: async () => [] };
  const orders = mapOrderHistoryResponse([
    { id: 3, orderNumber: 'CMD-2026-000003', status: 'IN_PREPARATION', deliveryMode: 'STANDARD', totalInclTax: 200.11, itemCount: 1, createdAt: '2026-11-29T00:35:00Z', invoiceUrl: 'https://invoice.stripe.com/i/acct_test/live_abc' },
    { id: 1, orderNumber: 'CMD-2026-000001', status: 'NEW', deliveryMode: 'STANDARD', totalInclTax: 200.11, itemCount: 1, createdAt: '2026-11-28T22:06:00Z', invoiceUrl: null },
  ]);
  const result = screen({}, {}, { file: 'src/components/pages/orders/order-history-page.tsx', name: 'OrderHistoryPage', props: {} },
    { api, user, initialState: { user, api, attempt: 0, orders, error: '' } });
  assert.match(result.html, /CMD-2026-000001/);
  assert.match(result.html, /En attente de paiement/);
  assert.equal(result.html.split('Voir la facture</').length - 1, 1, 'Only the paid order has an invoice button');
  const invoice = result.labelled('Voir la facture de la commande CMD-2026-000003');
  assert.ok(invoice, 'Missing invoice button of the paid order');
  assert.equal(result.labelled('Voir la facture de la commande CMD-2026-000001'), undefined);
  invoice.onPress();
  assert.deepEqual(result.opened, ['https://invoice.stripe.com/i/acct_test/live_abc']);
  assert.doesNotMatch(result.html, /example\.com/);
});

test('a failed order history shows the error and a retry, and no example order', () => {
  const user = { id: 'abc' };
  const api = { get: async () => [] };
  const result = screen({}, {}, { file: 'src/components/pages/orders/order-history-page.tsx', name: 'OrderHistoryPage', props: {} },
    { api, user, initialState: { user, api, attempt: 0, orders: [], error: 'Le service est temporairement indisponible.' } });
  assert.match(result.html, /Le service est temporairement indisponible\./);
  assert.doesNotMatch(result.html, /LOG-|CMD-|Voir la facture|Total/);
  result.press('Réessayer');
  assert.equal(result.updates.length, 1, 'Retry must start a new load');
  assert.equal(result.updates[0](0), 1);
});

test('a failed order detail shows the error and a retry, and no example order', () => {
  const api = { get: async () => ({}) };
  const result = screen({}, { id: '3' }, { file: 'src/components/pages/orders/order-detail-page.tsx', name: 'OrderDetailPage', props: {} },
    { api, initialState: { id: '3', api, attempt: 0, order: null, error: 'Le service est temporairement indisponible.' } });
  assert.match(result.html, /Le service est temporairement indisponible\./);
  assert.doesNotMatch(result.html, /LOG-|CMD-|Commande introuvable|Voir la facture/);
  result.press('Réessayer');
  assert.equal(result.updates.length, 1, 'Retry must start a new load');
  assert.equal(result.updates[0](0), 1);
});

test('the order detail shows the real address, tracking and order date, nothing invented', () => {
  const api = { get: async () => ({}) };
  const base = { id: 7, orderNumber: 'CMD-2026-000007', status: 'SHIPPED', deliveryMode: 'STANDARD', totalExclTax: 100, totalInclTax: 120,
    createdAt: '2026-11-29T12:00:00Z', invoiceUrl: null, items: [], shippingAddressId: 12, carrier: 'Colissimo', trackingNumber: '6A123' };
  const book = [{ id: 12, label: 'Maison', recipient: 'Ada L', street: '5 rue des Lilas', complement: '', zipCode: '75011', city: 'Paris', country: 'France', isDefault: true }];
  const render = (order) => screen({}, { id: '7' }, { file: 'src/components/pages/orders/order-detail-page.tsx', name: 'OrderDetailPage', props: {} },
    { api, initialState: { id: '7', api, attempt: 0, order, error: '' } }).html;
  const shipped = render(mapOrderDetailResponse(base, book));
  assert.match(shipped, /Ada L, 5 rue des Lilas, 75011 Paris, France/);
  assert.match(shipped, /Colissimo · 6A123/);
  assert.equal(shipped.split('29 novembre 2026').length - 1, 2, 'The order date, in the header and on the first step only');
  assert.doesNotMatch(shipped, /Aujourd|Demain|En cours de livraison|Livraison terminée|mise à jour|Suivi : CMD/);
  const waiting = render(mapOrderDetailResponse({ ...base, status: 'IN_PREPARATION', shippingAddressId: 99, carrier: null, trackingNumber: null }, book));
  assert.match(waiting, /Pas encore expédiée/);
  assert.match(waiting, /Adresse non disponible/);
  const delivered = render(mapOrderDetailResponse({ ...base, status: 'DELIVERED', carrier: null, trackingNumber: null }, book));
  assert.doesNotMatch(delivered, /Suivi :|Pas encore expédiée/);
});
