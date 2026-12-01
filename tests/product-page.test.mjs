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
  const alerts = [];
  const images = [];
  const mocks = {
    // react-native-web says « web »; deps.os renders the page as on a phone (Alert is recorded).
    'react-native': { ...native, Platform: { ...native.Platform, OS: deps.os ?? native.Platform.OS }, Alert: { alert: (...args) => alerts.push(args) },
      Linking: { openURL: async url => opened.push(url) }, Pressable: props => {
      buttons.push(props);
      return React.createElement(native.Pressable, props);
    } },
    'react-native-safe-area-context': { SafeAreaView: native.View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) },
    // Icons, leaders and torn edges are drawn with react-native-svg: decorative, not under test.
    'react-native-svg': (() => { const shape = () => null; return { __esModule: true, default: shape, Svg: shape, Path: shape, Circle: shape, Rect: shape, Line: shape }; })(),
    // A page that loads its data in an effect: its first state can be given (the server render runs no effect),
    // and the updates of its other states are recorded (a retry, for instance).
    ...(deps.initialState ? { react: { ...React, useState: init => init === undefined ? [deps.initialState, () => {}] : [React.useState(init)[0], update => updates.push(update)] } } : {}),
    // Or the page's own states, in the order it declares them (the next ones stay real); their updates are recorded as [index, value].
    ...(deps.states ? { react: { ...React, useState: (() => { let index = 0; return init => {
      const current = index++;
      return current < deps.states.length ? [deps.states[current], update => updates.push([current, update])] : React.useState(init);
    }; })() } } : {}),
    'expo-image': { Image: props => { images.push(props); return React.createElement(native.Image, props); } },
    'expo-router': { useLocalSearchParams: () => params, router: {
      replace: path => navigation.push(['replace', path]), push: path => navigation.push(['push', path]),
      canGoBack: () => false, back: () => navigation.push(['back']),
      navigate: path => navigation.push(['navigate', path]),
    }, usePathname: () => '/', useFocusEffect: () => {} },
  };
  function load(path) {
    if (path.endsWith('/use-api') || path.endsWith('\\use-api')) return { useApi: () => deps.api ?? null };
    if (path.endsWith('/use-auth') || path.endsWith('\\use-auth')) return { useAuth: () => ({ ready: true, user: deps.user ?? null, ...deps.auth }) };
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
  return { html, actions, navigation, press, control, labelled, opened, updates, alerts, images };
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
  result.labelled('Retour au catalogue').onPress();
  result.labelled('Voir mon panier').onPress();
  assert.deepEqual(result.navigation, [['replace', '/catalog'], ['push', '/cart']]);
});

test('successful product renders backend content and starts loading public reviews', () => {
  const result = screen({ data: {
    id: 1, slug: 'test-slug', title: 'Produit de test', brand: { name: 'Marque' }, category: { name: 'Catégorie' }, description: '<p>Description sûre</p><script>alert(1)</script>',
    variants: [{ id: 9, sku: 'SKU-9', values: { Couleur: 'Noir' }, priceInclTax: 100, regularPriceInclTax: 120, ecoTaxInclTax: null, available: true, lowStock: true, images: [] }],
    attributes: [{ name: 'Couleur', values: ['Noir'] }], specifications: [{ key: 'Poids', value: '100 g' }],
  } });
  for (const text of ['Produit de test', 'Marque', 'Catégorie', 'Description sûre', '100,00', '120,00', 'Stock faible', 'SKU-9', 'Poids', '100 g', 'Aucune image disponible', 'Chargement des avis', 'Connectez-vous pour donner votre avis']) assert.ok(result.html.includes(text), text);
  // No accessory sent (older server): no section, no placeholder text.
  assert.doesNotMatch(result.html, /Accessoires associés|pas encore disponibles/);
  assert.doesNotMatch(result.html, /alert\(1\)|<script/);
});

test('catalogue card displays real prices and opens the product by slug, not numeric ID', () => {
  const product = { id: 72, slug: 'slug-produit', title: 'Article test', brand: { name: 'Marque' }, category: { name: 'Catégorie' }, priceInclTax: 25, regularPriceInclTax: 30, imageUrl: null, available: false, variantCount: 2 };
  const result = screen({}, {}, { file: 'src/components/shared/catalog/catalog-products.tsx', name: 'ProductLink', props: { product } });
  for (const text of ['Article test', '25,00', '30,00', 'dès', 'Indisponible', 'Image indisponible']) assert.ok(result.html.includes(text), text);
  result.labelled('Voir Article test').onPress();
  assert.deepEqual(result.navigation, [['push', { pathname: '/product/[id]', params: { id: 'slug-produit' } }]]);
});

test('search results show the product as a row and open the actual product slug', () => {
  const product = { id: 73, slug: 'produit-recherche', title: 'Produit recherché', brand: { name: 'Marque', slug: 'marque' }, category: { name: 'Catégorie', slug: 'categorie' }, priceInclTax: 25, regularPriceInclTax: 30, imageUrl: null, available: true, variantCount: 2 };
  const search = screen({}, {}, { file: 'src/components/pages/search/search-product-card.tsx', name: 'SearchProductCard', props: { product } });
  for (const text of ['Produit recherché', '25,00', 'dès']) assert.ok(search.html.includes(text), text);
  search.labelled('Voir Produit recherché').onPress();
  assert.deepEqual(search.navigation, [['push', { pathname: '/product/[id]', params: { id: 'produit-recherche' } }]]);
  const single = screen({}, {}, { file: 'src/components/pages/search/search-product-card.tsx', name: 'SearchProductCard', props: { product: { ...product, variantCount: 1, regularPriceInclTax: null } } });
  assert.doesNotMatch(single.html, /dès|30,00/);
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
  assert.ok(footer.indexOf('Voir mon panier') < footer.indexOf('Ajouter au panier'), 'The cart link sits before the main action, which takes the width');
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

test('the order history lists the orders and opens each one, the invoice lives on the order page', () => {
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
  assert.doesNotMatch(result.html, /Voir la facture/);
  result.labelled('Commande CMD-2026-000003, En préparation, 200,11 €').onPress();
  assert.deepEqual(result.navigation.at(-1), ['navigate', { pathname: '/orders/[id]', params: { id: '3' } }]);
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
  // Visible text only: the screen-reader labels repeat it on purpose.
  assert.equal(shipped.replace(/ aria-label="[^"]*"/g, '').split('29 novembre 2026').length - 1, 2, 'The order date, in the header and on the first step only');
  assert.doesNotMatch(shipped, /Aujourd|Demain|En cours de livraison|Livraison terminée|mise à jour|Suivi : CMD/);
  const waiting = render(mapOrderDetailResponse({ ...base, status: 'IN_PREPARATION', shippingAddressId: 99, carrier: null, trackingNumber: null }, book));
  assert.match(waiting, /Pas encore expédiée/);
  assert.match(waiting, /Adresse non disponible/);
  const delivered = render(mapOrderDetailResponse({ ...base, status: 'DELIVERED', carrier: null, trackingNumber: null }, book));
  assert.doesNotMatch(delivered, /Suivi :|Pas encore expédiée/);
  // The invoice, when the order has one, opens from the order page.
  const api2 = { get: async () => ({}) };
  const paid = screen({}, { id: '7' }, { file: 'src/components/pages/orders/order-detail-page.tsx', name: 'OrderDetailPage', props: {} },
    { api: api2, initialState: { id: '7', api: api2, attempt: 0, order: mapOrderDetailResponse({ ...base, invoiceUrl: 'https://invoice.stripe.com/i/acct_test/live_abc' }, book), error: '' } });
  paid.labelled('Facture').onPress();
  assert.deepEqual(paid.opened, ['https://invoice.stripe.com/i/acct_test/live_abc']);
});

const keyboard = (available = true) => sellable(available, {
  attributes: [{ name: 'Couleur', values: ['Noir'] }, { name: 'Disposition', values: ['AZERTY'] }],
  variants: [{ id: 9, sku: 'SKU-9', values: { Disposition: 'AZERTY', Couleur: 'Noir' }, priceInclTax: 100, regularPriceInclTax: null, ecoTaxInclTax: null, available, lowStock: false, images: [] }],
});
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('on a phone, a successful add opens a dialog that can lead to the cart', async () => {
  for (const os of ['android', 'ios']) {
    const result = screen(keyboard(), undefined, undefined, { api: { post: async () => ({}) }, os });
    result.control('Ajouter Clavier test au panier').onPress();
    await tick();
    assert.equal(result.alerts.length, 1, os);
    const [title, message, buttons] = result.alerts[0];
    assert.equal(title, 'Ajouté au panier');
    assert.equal(message, 'Clavier test (Noir, AZERTY) a été ajouté à votre panier.');
    assert.deepEqual(buttons.map(button => button.text), ['Continuer mes achats', 'Voir mon panier']);
    assert.equal(buttons[0].onPress, undefined, 'Continuer mes achats only closes the dialog');
    buttons[1].onPress();
    assert.deepEqual(result.navigation, [['push', '/cart']]);
    assert.doesNotMatch(result.html, /add-to-cart-feedback/);
  }
});

test('on a phone, the dialog names a variant without attributes by its SKU', async () => {
  const result = screen(sellable(true), undefined, undefined, { api: { post: async () => ({}) }, os: 'android' });
  result.control('Ajouter Clavier test au panier').onPress();
  await tick();
  assert.equal(result.alerts[0][1], 'Clavier test (SKU-9) a été ajouté à votre panier.');
});

test('on a phone, a refused add opens an « Ajout impossible » dialog with the error', async () => {
  const api = { post: async () => { throw Object.assign(new Error('409'), { code: 'http_error', status: 409 }); } };
  const result = screen(keyboard(), undefined, undefined, { api, os: 'android' });
  result.control('Ajouter Clavier test au panier').onPress();
  await tick();
  assert.deepEqual(result.alerts, [['Ajout impossible', 'Stock insuffisant pour ajouter cet article.', [{ text: 'OK' }]]]);
});

test('on the web, adding to the cart opens no dialog: the message stays under the button', async () => {
  for (const post of [async () => ({}), async () => { throw Object.assign(new Error('x'), { code: 'network_error' }); }]) {
    const result = screen(keyboard(), undefined, undefined, { api: { post } });
    result.control('Ajouter Clavier test au panier').onPress();
    await tick();
    assert.deepEqual(result.alerts, []);
  }
});
const accessoryCard = (fields) => ({ id: 40, slug: 'housse-test', title: 'Housse test', brand: { name: 'Marque', slug: 'marque' }, category: { name: 'Housses', slug: 'housses' },
  priceInclTax: 19.9, regularPriceInclTax: null, imageUrl: null, available: true, variantCount: 1, ...fields });

test('a product without accessories shows no accessories section', () => {
  const result = screen(sellable(true, { accessories: [] }));
  assert.doesNotMatch(result.html, /Accessoires associés|pas encore disponibles/);
});

test('the accessories of a product are compact catalog cards that open their product', () => {
  const accessories = [accessoryCard({}), accessoryCard({ id: 41, slug: 'cable-test', title: 'Câble test', priceInclTax: 9.5, available: false, variantCount: 3 })];
  const result = screen(sellable(true, { accessories }));
  const section = result.html.slice(result.html.indexOf('Accessoires associés'));
  assert.ok(result.html.includes('Accessoires associés'), 'Missing accessories section');
  for (const text of ['Housse test', '19,90', 'Câble test', 'dès', '9,50', 'Indisponible', 'Image indisponible']) assert.ok(section.includes(text), text);
  assert.equal(section.split('>Indisponible<').length - 1, 1, 'Only the unavailable accessory says so');
  assert.doesNotMatch(section, /Voir le produit →|Housses/);
  result.labelled('Voir Câble test').onPress();
  assert.deepEqual(result.navigation, [['push', { pathname: '/product/[id]', params: { id: 'cable-test' } }]]);
});

test('sign-in and registration offer the e-mail only, and start it as before', () => {
  for (const mode of ['login', 'register']) {
    const calls = [];
    const auth = { busy: false, activeProvider: null, error: '', signIn: async (...args) => calls.push(['signIn', ...args]), register: async (...args) => calls.push(['register', ...args]) };
    const result = screen({}, {}, { file: 'src/components/pages/login/auth-methods.tsx', name: 'AuthMethods', props: { mode, onSwitchMode: () => {} } }, { auth });
    assert.doesNotMatch(result.html, /Google|Apple|>ou</, mode);
    const label = mode === 'register' ? 'S’inscrire avec un e-mail' : 'Continuer avec un e-mail';
    result.labelled(label).onPress();
    assert.deepEqual(calls, [mode === 'register' ? ['register', 'email'] : ['signIn', { mode: 'login', provider: 'email' }]]);
  }
  const register = screen({}, {}, { file: 'src/components/pages/login/auth-methods.tsx', name: 'AuthMethods', props: { mode: 'register', onSwitchMode: () => {} } }, { auth: { busy: false } });
  assert.match(register.html, /Créez votre compte client en quelques secondes avec votre adresse e-mail\./);
});

const CART_PAGE = { file: 'src/components/pages/cart/cart-page.tsx', name: 'CartPage', props: {} };
const apiSuggestion = (fields) => ({ variantId: 301, productName: 'Housse test', unitPriceExclTax: 16.5, vatRate: 20, available: true, imageUrl: null, ...fields });
const cartResponse = (items, suggested) => ({ items, suggestedAccessories: suggested });
const bagLine = { id: 1, variantId: 204, quantity: 1, productName: 'Sac test', unitPriceExclTax: 39, vatRate: 20, available: true, imageUrl: null };

test('cart suggestions come from the cart response, priced like a cart line', async () => {
  const { cartLines, getLineTotalInclTax, suggestedAccessories } = await import('../src/components/pages/cart/cart-logic.ts');
  const suggestions = suggestedAccessories(cartResponse([bagLine], [apiSuggestion({}), apiSuggestion({ variantId: 302, productName: 'Câble', unitPriceExclTax: '8.325', available: false })]));
  assert.deepEqual(suggestions.map(item => [item.variantId, item.name, item.available]), [[301, 'Housse test', true], [302, 'Câble', false]]);
  // The same rounding as a line of one unit.
  assert.equal(suggestions[0].priceInclTax, getLineTotalInclTax(cartLines([{ ...apiSuggestion({}), id: 301, quantity: 1 }])[0]));
  assert.equal(suggestions[0].priceInclTax, 19.8);
  assert.equal(suggestions[1].priceInclTax, 9.99);
  assert.deepEqual(suggestedAccessories(cartResponse([], [])), []);
  assert.deepEqual(suggestedAccessories({ items: [] }), [], 'An older server sends no suggestions');
  assert.deepEqual(suggestedAccessories(null), []);
});

test('the cart shows its suggested accessories, and no section without any', async () => {
  const { cartLines, suggestedAccessories } = await import('../src/components/pages/cart/cart-logic.ts');
  const api = { get: async () => ({}) };
  const shown = screen({}, {}, CART_PAGE, { api, states: [cartLines([bagLine]), suggestedAccessories(cartResponse([bagLine], [apiSuggestion({}), apiSuggestion({ variantId: 302, productName: 'Câble test', available: false })])), false, '', false] });
  assert.match(shown.html, /Accessoires suggérés/);
  assert.doesNotMatch(shown.html, /Articles disponibles|suggestions sont indisponibles/);
  assert.match(shown.html, /Housse test/);
  assert.match(shown.html, /19,80 €/);
  assert.equal(shown.labelled('Ajouter Housse test').disabled, false);
  const unavailable = shown.labelled('Ajouter Câble test');
  assert.equal(unavailable.disabled, true, 'The cart would refuse an unavailable accessory');
  assert.ok(shown.html.slice(shown.html.indexOf('Câble test')).includes('Indisponible'));
  for (const suggested of [[], undefined]) {
    const hidden = screen({}, {}, CART_PAGE, { api, states: [cartLines([bagLine]), suggestedAccessories({ items: [bagLine], suggestedAccessories: suggested }), false, '', false] });
    assert.doesNotMatch(hidden.html, /Accessoires suggérés|Articles disponibles|suggestions sont indisponibles/);
  }
});

test('the suggestions follow the cart: each change shows the answer of the server', async () => {
  const { cartLines, suggestedAccessories } = await import('../src/components/pages/cart/cart-logic.ts');
  const calls = [];
  const after = { add: cartResponse([bagLine, { ...bagLine, id: 2, variantId: 301, productName: 'Housse test' }], [apiSuggestion({ variantId: 303, productName: 'Sacoche' })]),
    patch: cartResponse([{ ...bagLine, quantity: 2 }], [apiSuggestion({ variantId: 304, productName: 'Filtre' })]),
    remove: cartResponse([], []) };
  const api = {
    get: async () => { calls.push(['get']); return cartResponse([], []); },
    post: async (...args) => { calls.push(['post', ...args]); return after.add; },
    patch: async (...args) => { calls.push(['patch', ...args]); return after.patch; },
    delete: async (...args) => { calls.push(['delete', ...args]); return after.remove; },
  };
  const result = screen({}, {}, CART_PAGE, { api, states: [cartLines([bagLine]), suggestedAccessories(cartResponse([bagLine], [apiSuggestion({})])), false, '', false] });
  const suggestionsShown = () => result.updates.filter(([index]) => index === 1).map(([, value]) => value.map(item => item.name));
  result.labelled('Ajouter Housse test').onPress();
  await tick();
  assert.deepEqual(calls.at(-1), ['post', '/api/cart/items', { variantId: 301, quantity: 1 }, { auth: false }]);
  result.labelled('Ajouter 1 Sac test').onPress();
  await tick();
  result.labelled('Supprimer Sac test').onPress();
  await tick();
  assert.deepEqual(suggestionsShown(), [['Sacoche'], ['Filtre'], []]);
  assert.equal(calls.some(([method, path]) => method === 'get' || String(path).includes('/api/catalog')), false, 'No catalog call, no extra read');
});

test('cart lines and suggestions show the product photo, or the catalog placeholder without one', async () => {
  const { cartLines, suggestedAccessories } = await import('../src/components/pages/cart/cart-logic.ts');
  const photo = (name) => `https://cdn.example.test/${name}.jpg`;
  const lines = cartLines([{ ...bagLine, imageUrl: photo('sac') }, { ...bagLine, id: 2, variantId: 205, productName: 'Souris test', imageUrl: null },
    { ...bagLine, id: 3, variantId: 206, productName: 'Clé test', imageUrl: 'javascript:alert(1)' }]);
  const suggestions = suggestedAccessories(cartResponse([], [apiSuggestion({ imageUrl: photo('housse') }), apiSuggestion({ variantId: 302, productName: 'Câble test', imageUrl: null })]));
  const result = screen({}, {}, CART_PAGE, { api: { get: async () => ({}) }, states: [lines, suggestions, false, '', false] });
  // Shown whole, like the catalog cards.
  assert.deepEqual(result.images.map(image => [image.source.uri, image.contentFit]), [[photo('sac'), 'contain'], [photo('housse'), 'contain']]);
  assert.doesNotMatch(result.html, /javascript:/, 'Only an http(s) photo is loaded');
  // Souris, Clé (lines) and Câble (suggestion) fall back to the catalog placeholder.
  assert.equal(result.html.split('Image indisponible').length - 1, 3);
  // The same placeholder as the catalog card.
  const card = screen({}, {}, { file: 'src/components/shared/catalog/catalog-products.tsx', name: 'ProductLink', props: { product: accessoryCard({}) } });
  assert.match(card.html, /Image indisponible/);
});

const headset = (available) => sellable(available, {
  id: 12, slug: 'sony-wh-1000xm5', title: 'Sony WH-1000XM5', vatRate: 20,
  attributes: [{ name: 'Couleur', values: ['Argent'] }],
  variants: [{ id: 6, sku: 'WH-ARG', values: { Couleur: 'Argent' }, priceInclTax: 380.11, regularPriceInclTax: null, ecoTaxInclTax: null, available, lowStock: false, images: [] }],
});

test('a signed-in customer follows a price drop or a return to stock from the product page', async () => {
  for (const [available, label, alertType] of [[true, 'Me prévenir d’une baisse de prix', 'PRICE_DROP'], [false, 'M’avertir du retour en stock', 'BACK_IN_STOCK']]) {
    const calls = [];
    const api = { post: async (...args) => { calls.push(args); return { id: 1 }; } };
    const result = screen(headset(available), undefined, undefined, { api, user: { sub: 'u1' } });
    assert.ok(result.labelled(label), `Missing ${label}`);
    const footer = result.html.slice(result.html.indexOf('data-testid="product-footer"'));
    assert.doesNotMatch(footer, new RegExp(label), 'Not in the fixed footer');
    result.labelled(label).onPress();
    await tick();
    assert.deepEqual(calls, [['/api/v1/notifications/alerts', { alertType, variantId: 6, productId: 12,
      productName: 'Sony WH-1000XM5 - Argent', productSlug: 'sony-wh-1000xm5', vatRate: 20 }]]);
    assert.equal('targetPriceExclTax' in calls[0][1], false, 'Any price drop: no target');
    assert.deepEqual(result.navigation, []);
  }
});

test('a single variant without values is followed under the product title alone', async () => {
  const calls = [];
  const result = screen(sellable(true, { vatRate: 5.5 }), undefined, undefined, { api: { post: async (...args) => { calls.push(args); return {}; } }, user: { sub: 'u1' } });
  result.labelled('Me prévenir d’une baisse de prix').onPress();
  await tick();
  assert.equal(calls[0][1].productName, 'Clavier test');
  assert.equal(calls[0][1].vatRate, 5.5);
});

test('a guest is invited to log in to be notified, and nothing is sent', async () => {
  const calls = [];
  const result = screen(headset(false), undefined, undefined, { api: { post: async (...args) => calls.push(args) } });
  assert.doesNotMatch(result.html, /M’avertir du retour en stock|Me prévenir/);
  result.labelled('Se connecter pour être averti').onPress();
  await tick();
  assert.deepEqual(result.navigation, [['push', '/login']]);
  assert.deepEqual(calls, []);
});

const ALERT_CARD = { file: 'src/components/pages/notifications/catalog-alert-card.tsx', name: 'CatalogAlertCard' };
const alertOf = (fields) => ({ id: 7, productId: 12, variantId: 6, alertType: 'PRICE_DROP', targetPriceExclTax: 316.76, active: true, triggeredAt: null,
  createdAt: '2026-11-30T10:00:00Z', productName: 'Sony WH-1000XM5 - Argent', productSlug: 'sony-wh-1000xm5', vatRate: 20, ...fields });

test('an alert card names the product, opens its page and shows its target TTC', async () => {
  const updates = [];
  const card = screen({}, {}, { ...ALERT_CARD, props: { alert: alertOf({}), busy: false, onUpdate: async (...args) => { updates.push(args); return true; }, onDelete: async () => {} } });
  assert.match(card.html, /Sony WH-1000XM5 - Argent/);
  assert.match(card.html, /Seuil cible : 380,11 € TTC/);
  assert.doesNotMatch(card.html, /Variante #6|€ HT/);
  card.labelled('Voir le produit Sony WH-1000XM5 - Argent').onPress();
  // On the followed variant, not the default one.
  assert.deepEqual(card.navigation, [['push', { pathname: '/product/[id]', params: { id: 'sony-wh-1000xm5', variant: '6' } }]]);
});

test('an older alert card keeps « Variante #id », HT prices and no link', () => {
  const card = screen({}, {}, { ...ALERT_CARD, props: { alert: alertOf({ productName: null, productSlug: null, vatRate: null, targetPriceExclTax: 249.9 }), busy: false, onUpdate: async () => true, onDelete: async () => {} } });
  assert.match(card.html, /Variante #6 · Produit #12/);
  assert.match(card.html, /Seuil cible : 249,90 € HT/);
  assert.equal(card.control('Voir le produit Variante #6'), undefined);
  assert.doesNotMatch(card.html, /Voir le produit/);
});

test('the alerts screen has no variant id form, and points to the product pages instead', () => {
  const user = { sub: 'u1' };
  const api = { get: async () => [] };
  const page = screen({}, {}, { file: 'src/components/pages/notifications/catalog-alerts-page.tsx', name: 'CatalogAlertsPage', props: {} },
    { api, user, initialState: { user, api, alerts: [alertOf({})], error: '' } });
  assert.match(page.html, /Créez une alerte depuis la fiche d’un produit\./);
  assert.doesNotMatch(page.html, /Nouvelle alerte|Identifiant de variante|identifiant/i);
  page.press('Voir le catalogue');
  assert.deepEqual(page.navigation, [['navigate', '/catalog']]);
});

test('« Modifier le prix » takes a TTC price and sends it HT, or HT as before without VAT rate', async () => {
  for (const [alert, typed, sent, label] of [
    [alertOf({}), '299,99', 249.99, /Nouveau prix cible TTC/],
    [alertOf({ vatRate: null }), '249,90', 249.9, /Nouveau prix cible HT/],
  ]) {
    const updates = [];
    // The card's states, in order: editing the price, the typed price, its error, confirming the deletion.
    const card = screen({}, {}, { ...ALERT_CARD, props: { alert, busy: false, onUpdate: async (...args) => { updates.push(args); return true; }, onDelete: async () => {} } },
      { states: [true, typed, undefined, false] });
    assert.match(card.html, label);
    card.labelled('Enregistrer le nouveau prix cible').onPress();
    await tick();
    assert.deepEqual(updates, [[7, { targetPriceExclTax: sent }]]);
  }
});

const NOTIFICATION_CARD = { file: 'src/components/pages/notifications/notification-item-card.tsx', name: 'NotificationItemCard' };

test('a notification about a product opens its page; the others are unchanged', async () => {
  const { mapNotificationResponse } = await import('../src/services/notifications-api.ts');
  const base = { id: 4, type: 'VARIANT_ALERT', title: 'Baisse de prix', message: 'Sony WH-1000XM5 - Argent est passé de 380,11 € à 378,91 € TTC.',
    read: true, readAt: null, createdAt: '2026-11-30T10:00:00Z', variantAlert: null };
  const linked = mapNotificationResponse({ ...base, productSlug: 'sony-wh-1000xm5', variantId: 13 });
  const card = screen({}, {}, { ...NOTIFICATION_CARD, props: { notification: linked, busy: false, onMarkRead: async () => {} } });
  assert.match(card.html, /378,91 € TTC/);
  card.labelled('Voir le produit : Baisse de prix').onPress();
  assert.deepEqual(card.navigation, [['push', { pathname: '/product/[id]', params: { id: 'sony-wh-1000xm5', variant: '13' } }]]);
  // An older server sends no variant: the product page opens on its default one.
  const older = mapNotificationResponse({ ...base, productSlug: 'sony-wh-1000xm5' });
  assert.equal(older.variantId, null);
  const olderCard = screen({}, {}, { ...NOTIFICATION_CARD, props: { notification: older, busy: false, onMarkRead: async () => {} } });
  olderCard.labelled('Voir le produit : Baisse de prix').onPress();
  assert.deepEqual(olderCard.navigation, [['push', { pathname: '/product/[id]', params: { id: 'sony-wh-1000xm5' } }]]);
  for (const notification of [mapNotificationResponse(base), mapNotificationResponse({ ...base, type: 'ORDER_UPDATE', productSlug: null })]) {
    assert.equal(notification.productSlug, null);
    const plain = screen({}, {}, { ...NOTIFICATION_CARD, props: { notification, busy: false, onMarkRead: async () => {} } });
    assert.doesNotMatch(plain.html, /Voir le produit/);
  }
});

const colours = () => sellable(true, {
  attributes: [{ name: 'Couleur', values: ['Noir', 'Argent'] }],
  variants: [
    { id: 12, sku: 'WH-NOIR', values: { Couleur: 'Noir' }, priceInclTax: 379, regularPriceInclTax: null, ecoTaxInclTax: null, available: true, lowStock: false, images: [] },
    { id: 13, sku: 'WH-ARG', values: { Couleur: 'Argent' }, priceInclTax: 378.91, regularPriceInclTax: null, ecoTaxInclTax: null, available: true, lowStock: false, images: [] },
  ],
});

test('a product link with ?variant= opens the page on that variant', () => {
  const result = screen(colours(), { id: 'test-slug', variant: '13' });
  assert.match(result.html, /Réf\. WH-ARG/);
  assert.match(result.html, /378,91/);
  assert.match(result.html, /Couleur : (<[^>]+>)?Argent/);
});

test('an unknown or invalid ?variant= falls back to the default variant', () => {
  for (const variant of [undefined, '99', 'abc', '0', '-13', '13.5', ['13', '12'], '']) {
    const result = screen(colours(), { id: 'test-slug', variant });
    assert.match(result.html, /Réf\. WH-NOIR/, String(variant));
  }
});

test('the variant of a product link is read only from a positive id', async () => {
  const { productHref, variantParam } = await import('../src/components/pages/product/product-logic.ts');
  assert.equal(variantParam('13'), 13);
  assert.equal(variantParam(' 13 '), 13);
  for (const raw of [undefined, '', 'abc', '0', '-1', '1e3', '13.5', ['13']]) assert.equal(variantParam(raw), undefined, String(raw));
  assert.deepEqual(productHref('sony', 13), { pathname: '/product/[id]', params: { id: 'sony', variant: '13' } });
  for (const none of [undefined, null, 0]) assert.deepEqual(productHref('sony', none), { pathname: '/product/[id]', params: { id: 'sony' } });
});
